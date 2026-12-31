/* azatoth-server.c — Tiny multi-threaded C HTTP server for Azatoth 0.1.3 mini
 * Zero external dependencies (glibc + pthread). No Python needed.
 */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <dirent.h>
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

#define LISTEN_PORT 8765
#define LLAMA_PORT  8080
#define MAX_BODY    (4 * 1024 * 1024)

static char g_web_dir[512] = "/usr/share/azatoth/web";
static char g_home_dir[512] = "/home/ia";
static char g_proj_dir[512] = "/home/ia/Projets";
static char g_docs_dir[512] = "/home/ia/Projets/Documents";
static char g_trash_dir[512] = "/home/ia/Projets/Corbeille";
static char g_bureau_dir[512] = "/home/ia/Bureau";

static void ensure_dir(const char *p) {
    mkdir(p, 0755);
}

static void url_decode(const char *src, char *dst, size_t max) {
    size_t i = 0;
    while (*src && i + 1 < max) {
        if (*src == '%' && src[1] && src[2]) {
            char hex[3] = { src[1], src[2], 0 };
            dst[i++] = (char)strtol(hex, NULL, 16);
            src += 3;
        } else if (*src == '+') {
            dst[i++] = ' ';
            src++;
        } else {
            dst[i++] = *src++;
        }
    }
    dst[i] = 0;
}

static void sanitize_name(const char *in, char *out, size_t max) {
    size_t j = 0;
    for (size_t i = 0; in[i] && j + 1 < max; i++) {
        unsigned char c = (unsigned char)in[i];
        if (c == '/' || c == '\\' || c == '\0' || c < 32 || c == '"' || c == '\'' || c == '`' || c == '$') continue;
        if (j == 0 && c == '.') continue;
        out[j++] = (char)c;
    }
    while (j > 0 && out[j - 1] == ' ') j--;
    out[j] = 0;
    if (j == 0) strncpy(out, "Application", max - 1);
}

static void json_escape(const char *src, char *dst, size_t max) {
    size_t j = 0;
    for (size_t i = 0; src[i] && j + 6 < max; i++) {
        unsigned char c = (unsigned char)src[i];
        if (c == '"' || c == '\\') { dst[j++] = '\\'; dst[j++] = (char)c; }
        else if (c == '\n') { dst[j++] = '\\'; dst[j++] = 'n'; }
        else if (c == '\r') { dst[j++] = '\\'; dst[j++] = 'r'; }
        else if (c == '\t') { dst[j++] = '\\'; dst[j++] = 't'; }
        else if (c >= 32) { dst[j++] = (char)c; }
    }
    dst[j] = 0;
}

static ssize_t write_all(int fd, const void *buf, size_t len) {
    const char *p = (const char *)buf;
    size_t left = len;
    while (left > 0) {
        ssize_t n = write(fd, p, left);
        if (n <= 0) {
            if (errno == EINTR) continue;
            return -1;
        }
        p += n;
        left -= (size_t)n;
    }
    return (ssize_t)len;
}

static void send_response(int fd, int code, const char *status, const char *ctype, const void *body, size_t blen) {
    char hdr[512];
    int hlen = snprintf(hdr, sizeof(hdr),
        "HTTP/1.1 %d %s\r\n"
        "Content-Type: %s\r\n"
        "Content-Length: %zu\r\n"
        "Cache-Control: no-store\r\n"
        "Connection: close\r\n\r\n",
        code, status, ctype, blen);
    write_all(fd, hdr, (size_t)hlen);
    if (body && blen > 0) write_all(fd, body, blen);
}

static void send_json(int fd, int code, const char *json) {
    send_response(fd, code, code == 200 ? "OK" : "Error", "application/json; charset=utf-8", json, strlen(json));
}

static const char *mime_type(const char *path) {
    const char *ext = strrchr(path, '.');
    if (!ext) return "application/octet-stream";
    if (strcmp(ext, ".html") == 0 || strcmp(ext, ".htm") == 0) return "text/html; charset=utf-8";
    if (strcmp(ext, ".css") == 0) return "text/css; charset=utf-8";
    if (strcmp(ext, ".js") == 0) return "application/javascript; charset=utf-8";
    if (strcmp(ext, ".json") == 0) return "application/json; charset=utf-8";
    if (strcmp(ext, ".svg") == 0) return "image/svg+xml";
    if (strcmp(ext, ".png") == 0) return "image/png";
    return "text/plain; charset=utf-8";
}

static void serve_file(int fd, const char *path) {
    int f = open(path, O_RDONLY);
    if (f < 0) {
        send_response(fd, 404, "Not Found", "text/plain", "Not Found", 9);
        return;
    }
    struct stat st;
    if (fstat(f, &st) < 0 || !S_ISREG(st.st_mode)) {
        close(f);
        send_response(fd, 404, "Not Found", "text/plain", "Not Found", 9);
        return;
    }
    char *buf = malloc((size_t)st.st_size + 1);
    if (!buf) { close(f); send_response(fd, 500, "Err", "text/plain", "OOM", 3); return; }
    ssize_t n = read(f, buf, (size_t)st.st_size);
    close(f);
    if (n < 0) n = 0;
    send_response(fd, 200, "OK", mime_type(path), buf, (size_t)n);
    free(buf);
}

static int connect_llama(void) {
    int s = socket(AF_INET, SOCK_STREAM, 0);
    if (s < 0) return -1;
    struct sockaddr_in sa = {0};
    sa.sin_family = AF_INET;
    sa.sin_port = htons(LLAMA_PORT);
    inet_pton(AF_INET, "127.0.0.1", &sa.sin_addr);
    struct timeval tv = { .tv_sec = 3, .tv_usec = 0 };
    setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof(tv));
    setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof(tv));
    if (connect(s, (struct sockaddr *)&sa, sizeof(sa)) < 0) {
        close(s);
        return -1;
    }
    return s;
}

static int check_llama_ready(void) {
    int s = connect_llama();
    if (s < 0) return 0;
    const char *req = "GET /health HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n";
    write_all(s, req, strlen(req));
    char buf[512];
    ssize_t n = read(s, buf, sizeof(buf) - 1);
    close(s);
    if (n <= 0) return 0;
    buf[n] = 0;
    return strstr(buf, "200 OK") != NULL;
}

static void get_keyboard(char *out, size_t max) {
    char p[600];
    snprintf(p, sizeof(p), "%s/.keyboard", g_proj_dir);
    FILE *f = fopen(p, "r");
    if (f) {
        if (fgets(out, (int)max, f)) {
            out[strcspn(out, "\r\n ")] = 0;
            fclose(f);
            if (strcmp(out, "fr") == 0 || strcmp(out, "us") == 0 || strcmp(out, "es") == 0) return;
        } else {
            fclose(f);
        }
    }
    strncpy(out, "fr", max - 1);
}

static void apply_keyboard(const char *layout) {
    const char *arg = "fr,us,es";
    if (strcmp(layout, "us") == 0) arg = "us,fr,es";
    else if (strcmp(layout, "es") == 0) arg = "es,fr,us";
    else layout = "fr";

    char p[600];
    snprintf(p, sizeof(p), "%s/.keyboard", g_proj_dir);
    FILE *f = fopen(p, "w");
    if (f) { fprintf(f, "%s\n", layout); fclose(f); }

    pid_t pid = fork();
    if (pid == 0) {
        execlp("setxkbmap", "setxkbmap", "-layout", arg, "-option", "grp:alt_shift_toggle", (char *)NULL);
        _exit(1);
    }
}

static void spawn_app_window(const char *title, const char *url) {
    pid_t pid = fork();
    if (pid == 0) {
        setsid();
        execl("/usr/local/bin/azatoth-open-app", "azatoth-open-app", "--url", url, "--title", title, (char *)NULL);
        _exit(1);
    }
}



static void handle_power(int fd, const char *method, const char *query) {
    int is_live = (access("/run/initramfs/live", F_OK) == 0 || access("/run/live/medium", F_OK) == 0);
    int has_swap = (access("/swapfile", F_OK) == 0);
    int can_hibernate = (!is_live && has_swap);
    if (strcmp(method, "GET") == 0) {
        char out[128];
        snprintf(out, sizeof(out), "{\"live\":%s,\"can_hibernate\":%s}",
                 is_live ? "true" : "false", can_hibernate ? "true" : "false");
        send_json(fd, 200, out);
        return;
    }
    if (strcmp(method, "POST") == 0) {
        if (strstr(query, "action=poweroff")) {
            send_json(fd, 200, "{\"ok\":true}");
            if (fork() == 0) { execlp("sudo", "sudo", "-n", "/usr/bin/poweroff", (char *)NULL); _exit(1); }
            return;
        } else if (strstr(query, "action=reboot")) {
            send_json(fd, 200, "{\"ok\":true}");
            if (fork() == 0) { execlp("sudo", "sudo", "-n", "/usr/bin/reboot", (char *)NULL); _exit(1); }
            return;
        } else if (strstr(query, "action=hibernate")) {
            if (!can_hibernate) {
                send_json(fd, 400, "{\"erreur\":\"Mise en veille prolongée disponible uniquement après installation sur le disque.\"}");
                return;
            }
            send_json(fd, 200, "{\"ok\":true}");
            if (fork() == 0) { execlp("sudo", "sudo", "-n", "/usr/bin/zzz", "-Z", (char *)NULL); _exit(1); }
            return;
        }
    }
    send_json(fd, 400, "{\"erreur\":\"Action inconnue\"}");
}

static void handle_get_clipboard(int fd) {
    FILE *fp = popen("xclip -selection clipboard -o 2>/dev/null || xclip -selection primary -o 2>/dev/null", "r");
    if (!fp) { send_response(fd, 200, "OK", "text/plain; charset=utf-8", "", 0); return; }
    size_t cap = 65536, len = 0;
    char *buf = malloc(cap);
    if (!buf) { pclose(fp); send_response(fd, 500, "Error", "text/plain", "", 0); return; }
    size_t n;
    while ((n = fread(buf + len, 1, cap - len, fp)) > 0) {
        len += n;
        if (len == cap && cap < 1024 * 1024) {
            cap *= 2;
            char *nb = realloc(buf, cap);
            if (!nb) break;
            buf = nb;
        } else if (len == cap) break;
    }
    pclose(fp);
    send_response(fd, 200, "OK", "text/plain; charset=utf-8", buf, len);
    free(buf);
}

static void set_clipboard(const char *data, size_t len) {
    const char *sels[2] = { "clipboard", "primary" };
    for (int i = 0; i < 2; i++) {
        int pfd[2];
        if (pipe(pfd) < 0) continue;
        pid_t pid = fork();
        if (pid == 0) {
            close(pfd[1]);
            dup2(pfd[0], STDIN_FILENO);
            close(pfd[0]);
            int dn = open("/dev/null", O_WRONLY);
            if (dn >= 0) { dup2(dn, STDOUT_FILENO); dup2(dn, STDERR_FILENO); close(dn); }
            execlp("xclip", "xclip", "-selection", sels[i], "-i", (char *)NULL);
            _exit(1);
        }
        close(pfd[0]);
        write_all(pfd[1], data, len);
        close(pfd[1]);
        waitpid(pid, NULL, 0);
    }
}

static void proxy_chat(int client_fd, const char *body, size_t body_len) {
    int s = socket(AF_INET, SOCK_STREAM, 0);
    if (s < 0) { send_json(client_fd, 502, "{\"erreur\":\"socket\"}"); return; }
    struct sockaddr_in sa = {0};
    sa.sin_family = AF_INET;
    sa.sin_port = htons(LLAMA_PORT);
    inet_pton(AF_INET, "127.0.0.1", &sa.sin_addr);
    if (connect(s, (struct sockaddr *)&sa, sizeof(sa)) < 0) {
        close(s);
        send_json(client_fd, 503, "{\"erreur\":\"Moteur IA non prêt\"}");
        return;
    }
    char hdr[512];
    int hlen = snprintf(hdr, sizeof(hdr),
        "POST /v1/chat/completions HTTP/1.1\r\n"
        "Host: 127.0.0.1:8080\r\n"
        "Content-Type: application/json\r\n"
        "Content-Length: %zu\r\n"
        "Connection: close\r\n\r\n", body_len);
    write_all(s, hdr, (size_t)hlen);
    write_all(s, body, body_len);

    char buf[8192];
    ssize_t n;
    while ((n = read(s, buf, sizeof(buf))) > 0) {
        if (write_all(client_fd, buf, (size_t)n) < 0) break;
    }
    close(s);
}

static void handle_client(int fd) {
    char *req = malloc(MAX_BODY + 8192);
    if (!req) { close(fd); return; }
    size_t total = 0, hdr_end = 0, content_len = 0;

    while (total < 8191) {
        ssize_t n = read(fd, req + total, 8191 - total);
        if (n <= 0) break;
        total += (size_t)n;
        req[total] = 0;
        char *p = strstr(req, "\r\n\r\n");
        if (p) {
            hdr_end = (size_t)(p - req) + 4;
            char *cl = strcasestr(req, "Content-Length:");
            if (cl && cl < p) content_len = (size_t)strtoul(cl + 15, NULL, 10);
            break;
        }
    }
    if (hdr_end == 0) { free(req); close(fd); return; }
    if (content_len > MAX_BODY) content_len = MAX_BODY;
    while (total < hdr_end + content_len) {
        ssize_t n = read(fd, req + total, (hdr_end + content_len) - total);
        if (n <= 0) break;
        total += (size_t)n;
    }
    req[total] = 0;

    char method[16] = {0}, raw_path[1024] = {0};
    sscanf(req, "%15s %1023s", method, raw_path);
    char *qmark = strchr(raw_path, '?');
    char query[512] = {0};
    if (qmark) { strncpy(query, qmark + 1, sizeof(query) - 1); *qmark = 0; }
    const char *body = req + hdr_end;
    size_t blen = total > hdr_end ? total - hdr_end : 0;

    if (strcmp(method, "GET") == 0 && strcmp(raw_path, "/api/status") == 0) {
        int ready = check_llama_ready();
        char kb[16] = "fr";
        get_keyboard(kb, sizeof(kb));
        char out[256];
        snprintf(out, sizeof(out),
            "{\"ready\":%s,\"version\":\"Azatoth 0.1.3 mini\",\"model\":\"LFM3 1.7B Frontend Coder\",\"keyboard\":\"%s\"}",
            ready ? "true" : "false", kb);
        send_json(fd, 200, out);
    } else if (strcmp(method, "POST") == 0 && strcmp(raw_path, "/api/chat") == 0) {
        proxy_chat(fd, body, blen);
    } else if (strcmp(raw_path, "/api/power") == 0) {
        handle_power(fd, method, query);
    } else if (strcmp(method, "GET") == 0 && strcmp(raw_path, "/api/clipboard") == 0) {
        handle_get_clipboard(fd);
    } else if (strcmp(method, "POST") == 0 && strcmp(raw_path, "/api/clipboard") == 0) {
        set_clipboard(body, blen);
        send_json(fd, 200, "{\"ok\":true}");
    } else if (strcmp(method, "POST") == 0 && strcmp(raw_path, "/api/keyboard") == 0) {
        char kb[16] = "fr";
        if (strstr(body, "\"us\"") || strcmp(body, "us") == 0) strcpy(kb, "us");
        else if (strstr(body, "\"es\"") || strcmp(body, "es") == 0) strcpy(kb, "es");
        apply_keyboard(kb);
        char out[64];
        snprintf(out, sizeof(out), "{\"ok\":true,\"keyboard\":\"%s\"}", kb);
        send_json(fd, 200, out);
    } else if (strcmp(method, "POST") == 0 && strcmp(raw_path, "/api/test") == 0) {
        char name_raw[128] = "Apercu", name[128] = "Apercu";
        char *np = strstr(query, "name=");
        if (np) { url_decode(np + 5, name_raw, sizeof(name_raw)); sanitize_name(name_raw, name, sizeof(name)); }
        FILE *f = fopen("/tmp/azatoth-test.html", "wb");
        if (f) { fwrite(body, 1, blen, f); fclose(f); }
        char title[160], url[128];
        snprintf(title, sizeof(title), "Test - %s", name);
        snprintf(url, sizeof(url), "http://127.0.0.1:%d/preview/test.html?t=%ld", LISTEN_PORT, (long)time(NULL));
        spawn_app_window(title, url);
        send_json(fd, 200, "{\"ok\":true}");
    } else if (strcmp(method, "POST") == 0 && strcmp(raw_path, "/api/save") == 0) {
        char name_raw[128] = "Application", name[128] = "Application";
        char *np = strstr(query, "name=");
        if (np) { url_decode(np + 5, name_raw, sizeof(name_raw)); sanitize_name(name_raw, name, sizeof(name)); }
        ensure_dir(g_proj_dir);
        ensure_dir(g_bureau_dir);
        char html_path[700], desk_path[700];
        snprintf(html_path, sizeof(html_path), "%s/%s.html", g_proj_dir, name);
        FILE *f = fopen(html_path, "wb");
        if (!f) { send_json(fd, 500, "{\"erreur\":\"Impossible d'écrire le fichier\"}"); }
        else {
            fwrite(body, 1, blen, f);
            fclose(f);
            snprintf(desk_path, sizeof(desk_path), "%s/%s.desktop", g_bureau_dir, name);
            FILE *df = fopen(desk_path, "w");
            if (df) {
                fprintf(df,
                    "[Desktop Entry]\n"
                    "Type=Application\n"
                    "Name=%s\n"
                    "Exec=/usr/local/bin/azatoth-open-app --file \"%s\" --title \"%s\"\n"
                    "Icon=applications-internet\n"
                    "Terminal=false\n",
                    name, html_path, name);
                fclose(df);
                chmod(desk_path, 0755);
            }
            char esc[256], out[384];
            json_escape(name, esc, sizeof(esc));
            snprintf(out, sizeof(out), "{\"ok\":true,\"name\":\"%s\"}", esc);
            send_json(fd, 200, out);
        }
    } else if (strcmp(method, "GET") == 0 && strcmp(raw_path, "/api/apps") == 0) {
        DIR *d = opendir(g_proj_dir);
        char *out = malloc(65536);
        size_t pos = 0;
        pos += (size_t)snprintf(out + pos, 65536 - pos, "[");
        int first = 1;
        if (d) {
            struct dirent *de;
            while ((de = readdir(d)) != NULL) {
                size_t l = strlen(de->d_name);
                if (l > 5 && strcmp(de->d_name + l - 5, ".html") == 0 && de->d_name[0] != '.') {
                    char nm[256], esc[300];
                    strncpy(nm, de->d_name, l - 5); nm[l - 5] = 0;
                    json_escape(nm, esc, sizeof(esc));
                    pos += (size_t)snprintf(out + pos, 65536 - pos, "%s\"%s\"", first ? "" : ",", esc);
                    first = 0;
                }
            }
            closedir(d);
        }
        pos += (size_t)snprintf(out + pos, 65536 - pos, "]");
        send_json(fd, 200, out);
        free(out);
    } else if (strcmp(method, "GET") == 0 && strcmp(raw_path, "/api/documents") == 0) {
        ensure_dir(g_docs_dir);
        DIR *d = opendir(g_docs_dir);
        char *out = malloc(65536);
        size_t pos = 0;
        pos += (size_t)snprintf(out + pos, 65536 - pos, "[");
        int first = 1;
        if (d) {
            struct dirent *de;
            while ((de = readdir(d)) != NULL) {
                size_t l = strlen(de->d_name);
                if (l > 5 && strcmp(de->d_name + l - 5, ".html") == 0 && de->d_name[0] != '.') {
                    char nm[256], esc[300];
                    strncpy(nm, de->d_name, l - 5); nm[l - 5] = 0;
                    json_escape(nm, esc, sizeof(esc));
                    pos += (size_t)snprintf(out + pos, 65536 - pos, "%s\"%s\"", first ? "" : ",", esc);
                    first = 0;
                }
            }
            closedir(d);
        }
        pos += (size_t)snprintf(out + pos, 65536 - pos, "]");
        send_json(fd, 200, out);
        free(out);
    } else if (strncmp(raw_path, "/api/documents/", 15) == 0) {
        char dec[128], name[128], p[700];
        url_decode(raw_path + 15, dec, sizeof(dec));
        sanitize_name(dec, name, sizeof(name));
        ensure_dir(g_docs_dir);
        snprintf(p, sizeof(p), "%s/%s.html", g_docs_dir, name);
        if (strcmp(method, "GET") == 0) {
            serve_file(fd, p);
        } else if (strcmp(method, "POST") == 0) {
            FILE *f = fopen(p, "wb");
            if (f) { fwrite(body, 1, blen, f); fclose(f); send_json(fd, 200, "{\"ok\":true}"); }
            else send_json(fd, 500, "{\"erreur\":\"écriture impossible\"}");
        } else if (strcmp(method, "DELETE") == 0) {
            ensure_dir(g_trash_dir);
            char tp[700];
            snprintf(tp, sizeof(tp), "%s/%ld-%s.html", g_trash_dir, (long)time(NULL), name);
            rename(p, tp);
            send_json(fd, 200, "{\"ok\":true}");
        }
    } else if (strcmp(method, "GET") == 0 && strcmp(raw_path, "/preview/test.html") == 0) {
        serve_file(fd, "/tmp/azatoth-test.html");
    } else if (strcmp(method, "GET") == 0 && strncmp(raw_path, "/app/", 5) == 0) {
        char dec[256], name[256], p[700];
        url_decode(raw_path + 5, dec, sizeof(dec));
        sanitize_name(dec, name, sizeof(name));
        snprintf(p, sizeof(p), "%s/%s", g_proj_dir, name);
        serve_file(fd, p);
    } else if (strcmp(method, "GET") == 0) {
        char rel[512] = "index.html";
        if (strcmp(raw_path, "/") != 0) {
            if (strstr(raw_path, "..")) { send_response(fd, 403, "Forbidden", "text/plain", "Forbidden", 9); free(req); close(fd); return; }
            strncpy(rel, raw_path[0] == '/' ? raw_path + 1 : raw_path, sizeof(rel) - 1);
        }
        char p[1024];
        snprintf(p, sizeof(p), "%s/%s", g_web_dir, rel);
        serve_file(fd, p);
    } else {
        send_response(fd, 405, "Method Not Allowed", "text/plain", "Method Not Allowed", 18);
    }

    free(req);
    close(fd);
}

static void *client_thread(void *arg) {
    int fd = *(int *)arg;
    free(arg);
    handle_client(fd);
    return NULL;
}

int main(void) {
    signal(SIGPIPE, SIG_IGN);
    signal(SIGCHLD, SIG_IGN);
    const char *home = getenv("HOME");
    if (home && home[0]) strncpy(g_home_dir, home, sizeof(g_home_dir) - 1);
    const char *wd = getenv("AZATOTH_WEB");
    if (wd && wd[0]) strncpy(g_web_dir, wd, sizeof(g_web_dir) - 1);

    snprintf(g_proj_dir, sizeof(g_proj_dir), "%s/Projets", g_home_dir);
    snprintf(g_docs_dir, sizeof(g_docs_dir), "%s/Projets/Documents", g_home_dir);
    snprintf(g_trash_dir, sizeof(g_trash_dir), "%s/Projets/Corbeille", g_home_dir);
    snprintf(g_bureau_dir, sizeof(g_bureau_dir), "%s/Bureau", g_home_dir);
    ensure_dir(g_proj_dir);
    ensure_dir(g_docs_dir);
    ensure_dir(g_trash_dir);
    ensure_dir(g_bureau_dir);

    int srv = socket(AF_INET, SOCK_STREAM, 0);
    int opt = 1;
    setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt));
    struct sockaddr_in sa = {0};
    sa.sin_family = AF_INET;
    sa.sin_port = htons(LISTEN_PORT);
    inet_pton(AF_INET, "127.0.0.1", &sa.sin_addr);
    if (bind(srv, (struct sockaddr *)&sa, sizeof(sa)) < 0 || listen(srv, 32) < 0) {
        perror("azatoth-server bind/listen");
        return 1;
    }

    for (;;) {
        int cfd = accept(srv, NULL, NULL);
        if (cfd < 0) continue;
        int *pfd = malloc(sizeof(int));
        *pfd = cfd;
        pthread_t th;
        if (pthread_create(&th, NULL, client_thread, pfd) == 0) pthread_detach(th);
        else { close(cfd); free(pfd); }
    }
}
