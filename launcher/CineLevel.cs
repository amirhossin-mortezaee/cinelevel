// CineLevel desktop launcher (C# 5, .NET Framework 4.x)
// - Serves the bundled web app (www/) on http://127.0.0.1:<port>/ with a tiny static HTTP server.
// - Opens Chrome (or Edge when Chrome is not installed) in app-window mode with a dedicated profile so data (IndexedDB/SQLite) persists.
// - Launching a new CineLevel takes over: any previous launcher and its app window are closed,
//   the old service-worker cache is wiped, and the fresh release is served. This is what makes
//   "download the new zip, extract over the old folder, run the exe" actually show the new version.
using System;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;

namespace CineLevelLauncher
{
    internal static class Program
    {
        private const int DefaultPort = 47821;
        private const string PingPath = "/__cinelevel_ping";
        private const string PingBody = "CineLevelPing";

        [STAThread]
        private static int Main(string[] args)
        {
            bool serverOnly = HasArg(args, "--server-only");
            bool noShortcut = HasArg(args, "--no-shortcut") || serverOnly;
            int port = DefaultPort;
            string portArg = GetArgValue(args, "--port=");
            if (portArg != null)
            {
                int parsed;
                if (int.TryParse(portArg, out parsed) && parsed > 1024 && parsed < 65536) port = parsed;
            }

            string exeDir = AppDomain.CurrentDomain.BaseDirectory;
            string wwwDir = Path.Combine(exeDir, "www");
            if (!Directory.Exists(wwwDir))
            {
                if (!serverOnly)
                {
                    System.Windows.Forms.MessageBox.Show(
                        "The 'www' folder was not found next to CineLevel.exe.\n\nPlease extract the whole CineLevel folder (CineLevel.exe + www) and run it again.",
                        "CineLevel", System.Windows.Forms.MessageBoxButtons.OK, System.Windows.Forms.MessageBoxIcon.Error);
                }
                return 1;
            }

            // Close a previous launcher / app window first so the port is free and the
            // browser does not keep showing the old release from its service-worker cache.
            if (!serverOnly) CloseRunningApp();
            WipeServiceWorkerState();

            // Start the static server, or detect an already running CineLevel instance.
            TcpListener listener = null;
            bool alreadyRunning = false;
            for (int p = port; p < port + 25; p++)
            {
                try
                {
                    TcpListener candidate = new TcpListener(IPAddress.Loopback, p);
                    candidate.Start();
                    listener = candidate;
                    port = p;
                    break;
                }
                catch (SocketException)
                {
                    if (p == port && Ping(port))
                    {
                        alreadyRunning = true;
                        break;
                    }
                }
            }

            if (listener == null && !alreadyRunning)
            {
                if (!serverOnly)
                {
                    System.Windows.Forms.MessageBox.Show(
                        "Could not start the local server (no free port found near " + DefaultPort + ").",
                        "CineLevel", System.Windows.Forms.MessageBoxButtons.OK, System.Windows.Forms.MessageBoxIcon.Error);
                }
                return 1;
            }

            if (listener != null)
            {
                TcpListener server = listener;
                Thread thread = new Thread(delegate() { ServeLoop(server, wwwDir); });
                thread.IsBackground = true;
                thread.Start();
            }

            if (serverOnly)
            {
                // Keeps the process alive for testing / scripting.
                Thread.Sleep(Timeout.Infinite);
                return 0;
            }

            if (!noShortcut) EnsureDesktopShortcut();

            // shell=desktop tells the app it runs from the local launcher (no service worker).
            string url = "http://127.0.0.1:" + port + "/?shell=desktop";

            if (alreadyRunning)
            {
                // Another launcher owns the server; just open a new app window into it.
                OpenBrowser(url);
                return 0;
            }

            Process browser = OpenBrowser(url);
            if (browser != null)
            {
                try { browser.WaitForExit(); }
                catch { }
            }
            else
            {
                // Default-browser fallback: no process handle to wait on. Keep serving for a while.
                Thread.Sleep(TimeSpan.FromMinutes(30));
            }
            return 0;
        }

        private static bool HasArg(string[] args, string flag)
        {
            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], flag, StringComparison.OrdinalIgnoreCase)) return true;
            }
            return false;
        }

        private static string GetArgValue(string[] args, string prefix)
        {
            for (int i = 0; i < args.Length; i++)
            {
                if (args[i].StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) return args[i].Substring(prefix.Length);
            }
            return null;
        }

        /* ------------------------- Takeover from older copies ------------------------- */

        private static string ProfileDir()
        {
            return Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "CineLevel", "BrowserProfile");
        }

        // Stops other CineLevel launchers and the app windows that use the dedicated profile
        // (never the user's normal browser windows, which use a different profile).
        private static void CloseRunningApp()
        {
            try
            {
                int self = Process.GetCurrentProcess().Id;
                Process[] launchers = Process.GetProcessesByName("CineLevel");
                for (int i = 0; i < launchers.Length; i++)
                {
                    Process p = launchers[i];
                    try
                    {
                        if (p.Id == self) continue;
                        p.Kill();
                        p.WaitForExit(1500);
                    }
                    catch { }
                    finally { p.Dispose(); }
                }
            }
            catch { }

            try
            {
                string profile = ProfileDir();
                // Only shell processes carry the profile on their command line; each one is
                // asked to close first and killed if it does not exit promptly.
                string query = "SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name='msedge.exe' OR Name='chrome.exe' OR Name='firefox.exe'";
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(query))
                using (ManagementObjectCollection results = searcher.Get())
                {
                    foreach (ManagementObject mo in results)
                    {
                        try
                        {
                            object cmdObj = mo["CommandLine"];
                            string cmd = cmdObj == null ? null : cmdObj.ToString();
                            if (cmd == null || cmd.IndexOf(profile, StringComparison.OrdinalIgnoreCase) < 0) continue;
                            int pid = Convert.ToInt32(mo["ProcessId"]);
                            try
                            {
                                using (Process p = Process.GetProcessById(pid))
                                {
                                    p.Kill();
                                    p.WaitForExit(1500);
                                }
                            }
                            catch { }
                        }
                        catch { }
                    }
                }
            }
            catch { }
        }

        // Removes the browser's service-worker store for the app profile. The app data
        // (IndexedDB / SQLite) lives elsewhere and is left untouched.
        private static void WipeServiceWorkerState()
        {
            try
            {
                string sw = Path.Combine(ProfileDir(), "Default", "Service Worker");
                for (int attempt = 0; attempt < 8 && Directory.Exists(sw); attempt++)
                {
                    try
                    {
                        Directory.Delete(sw, true);
                        break;
                    }
                    catch
                    {
                        Thread.Sleep(250);
                    }
                }
            }
            catch { }
        }

        /* ------------------------- Browser launch ------------------------- */

        private static Process OpenBrowser(string url)
        {
            string profileDir = ProfileDir();
            try { Directory.CreateDirectory(profileDir); } catch { }

            string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            // Chrome first, then Edge: the app runs in whichever Chromium browser is installed.
            string[] candidates = new string[]
            {
                Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe")
            };

            string arguments = "--app=\"" + url + "\" --user-data-dir=\"" + profileDir + "\" --no-first-run --no-default-browser-check --disable-background-mode --window-size=1280,880";
            for (int i = 0; i < candidates.Length; i++)
            {
                try
                {
                    if (!File.Exists(candidates[i])) continue;
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = candidates[i];
                    psi.Arguments = arguments;
                    psi.UseShellExecute = false;
                    return Process.Start(psi);
                }
                catch
                {
                    // try the next browser
                }
            }

            try
            {
                ProcessStartInfo fallback = new ProcessStartInfo(url);
                fallback.UseShellExecute = true;
                Process.Start(fallback);
            }
            catch { }
            return null;
        }

        private static void EnsureDesktopShortcut()
        {
            try
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                if (string.IsNullOrEmpty(desktop)) return;
                string lnk = Path.Combine(desktop, "CineLevel.lnk");
                if (File.Exists(lnk)) return;

                string exePath = Process.GetCurrentProcess().MainModule.FileName;
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType == null) return;
                object shell = Activator.CreateInstance(shellType);
                object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
                if (shortcut == null) return;
                Type sc = shortcut.GetType();
                sc.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { exePath });
                sc.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { AppDomain.CurrentDomain.BaseDirectory });
                sc.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { exePath + ",0" });
                sc.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "CineLevel - watch journal with XP and levels" });
                sc.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
            }
            catch
            {
                // Shortcut is a convenience only; never block startup because of it.
            }
        }

        private static bool Ping(int port)
        {
            try
            {
                using (TcpClient client = new TcpClient())
                {
                    IAsyncResult ar = client.BeginConnect(IPAddress.Loopback, port, null, null);
                    if (!ar.AsyncWaitHandle.WaitOne(350)) return false;
                    client.EndConnect(ar);
                    client.ReceiveTimeout = 800;
                    NetworkStream stream = client.GetStream();
                    byte[] req = Encoding.ASCII.GetBytes("GET " + PingPath + " HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n");
                    stream.Write(req, 0, req.Length);
                    byte[] buffer = new byte[512];
                    int total = 0;
                    while (total < buffer.Length)
                    {
                        int n = stream.Read(buffer, total, buffer.Length - total);
                        if (n <= 0) break;
                        total += n;
                    }
                    string response = Encoding.ASCII.GetString(buffer, 0, total);
                    return response.IndexOf(PingBody, StringComparison.Ordinal) >= 0;
                }
            }
            catch
            {
                return false;
            }
        }

        /* ------------------------- Tiny static server ------------------------- */

        private static void ServeLoop(TcpListener listener, string wwwDir)
        {
            string root = Path.GetFullPath(wwwDir);
            while (true)
            {
                TcpClient client = null;
                try { client = listener.AcceptTcpClient(); }
                catch { break; }
                ThreadPool.QueueUserWorkItem(delegate(object state)
                {
                    try { HandleClient((TcpClient)state, root); }
                    catch { }
                }, client);
            }
        }

        private static void HandleClient(TcpClient client, string root)
        {
            using (client)
            {
                try
                {
                    client.ReceiveTimeout = 5000;
                    client.SendTimeout = 10000;
                    NetworkStream stream = client.GetStream();

                    byte[] buffer = new byte[16384];
                    int length = 0;
                    int headerEnd = -1;
                    while (length < buffer.Length)
                    {
                        int n = stream.Read(buffer, length, buffer.Length - length);
                        if (n <= 0) break;
                        length += n;
                        headerEnd = IndexOfHeaderEnd(buffer, length);
                        if (headerEnd >= 0) break;
                    }
                    if (headerEnd < 0) return;

                    string head = Encoding.ASCII.GetString(buffer, 0, headerEnd);
                    string firstLine = head.Split(new string[] { "\r\n" }, StringSplitOptions.None)[0];
                    string[] parts = firstLine.Split(' ');
                    if (parts.Length < 2) return;
                    string method = parts[0].ToUpperInvariant();
                    string target = parts[1];

                    if (target == PingPath || target.StartsWith(PingPath + "?"))
                    {
                        SendText(stream, method, 200, "OK", "text/plain; charset=utf-8", PingBody, "no-store");
                        return;
                    }

                    string path = target;
                    int q = path.IndexOfAny(new char[] { '?', '#' });
                    if (q >= 0) path = path.Substring(0, q);
                    try { path = Uri.UnescapeDataString(path); } catch { }
                    path = path.Replace('\\', '/');
                    while (path.StartsWith("/")) path = path.Substring(1);
                    if (path.Length == 0 || path.EndsWith("/")) path += "index.html";

                    string full = Path.GetFullPath(Path.Combine(root, path.Replace('/', Path.DirectorySeparatorChar)));
                    string rootPrefix = root.EndsWith(Path.DirectorySeparatorChar.ToString()) ? root : root + Path.DirectorySeparatorChar;
                    if (!full.StartsWith(rootPrefix, StringComparison.OrdinalIgnoreCase))
                    {
                        SendText(stream, method, 403, "Forbidden", "text/plain; charset=utf-8", "Forbidden", "no-store");
                        return;
                    }

                    if (Directory.Exists(full)) full = Path.Combine(full, "index.html");
                    if (!File.Exists(full))
                    {
                        SendText(stream, method, 404, "Not Found", "text/plain; charset=utf-8", "Not Found", "no-store");
                        return;
                    }

                    byte[] body = File.ReadAllBytes(full);
                    string ext = (Path.GetExtension(full) ?? string.Empty).ToLowerInvariant();
                    string mime = MimeFor(ext);
                    bool longLived = ext == ".wasm" || ext == ".ttf" || ext == ".png" || ext == ".ico";
                    // Assets are content-hashed by Vite; entry files (html, sw.js, manifest, registerSW.js) must revalidate.
                    string cache = longLived ? "public, max-age=31536000, immutable" : "no-cache";
                    SendBytes(stream, method, 200, "OK", mime, body, cache);
                }
                catch
                {
                    // Connection dropped or timed out; nothing useful to do.
                }
            }
        }

        private static int IndexOfHeaderEnd(byte[] data, int length)
        {
            for (int i = 0; i + 3 < length; i++)
            {
                if (data[i] == 13 && data[i + 1] == 10 && data[i + 2] == 13 && data[i + 3] == 10) return i;
            }
            return -1;
        }

        private static string MimeFor(string ext)
        {
            switch (ext)
            {
                case ".html": return "text/html; charset=utf-8";
                case ".js": return "text/javascript; charset=utf-8";
                case ".mjs": return "text/javascript; charset=utf-8";
                case ".css": return "text/css; charset=utf-8";
                case ".json": return "application/json; charset=utf-8";
                case ".webmanifest": return "application/manifest+json; charset=utf-8";
                case ".wasm": return "application/wasm";
                case ".ttf": return "font/ttf";
                case ".woff": return "font/woff";
                case ".woff2": return "font/woff2";
                case ".png": return "image/png";
                case ".ico": return "image/x-icon";
                case ".svg": return "image/svg+xml";
                case ".txt": return "text/plain; charset=utf-8";
                default: return "application/octet-stream";
            }
        }

        private static void SendText(NetworkStream stream, string method, int code, string reason, string mime, string text, string cache)
        {
            SendBytes(stream, method, code, reason, mime, Encoding.UTF8.GetBytes(text), cache);
        }

        private static void SendBytes(NetworkStream stream, string method, int code, string reason, string mime, byte[] body, string cache)
        {
            StringBuilder sb = new StringBuilder();
            sb.Append("HTTP/1.1 ").Append(code).Append(' ').Append(reason).Append("\r\n");
            sb.Append("Content-Type: ").Append(mime).Append("\r\n");
            sb.Append("Content-Length: ").Append(body.Length).Append("\r\n");
            sb.Append("Cache-Control: ").Append(cache).Append("\r\n");
            sb.Append("X-Content-Type-Options: nosniff\r\n");
            sb.Append("Referrer-Policy: no-referrer\r\n");
            sb.Append("Connection: close\r\n\r\n");
            byte[] header = Encoding.ASCII.GetBytes(sb.ToString());
            stream.Write(header, 0, header.Length);
            if (method != "HEAD") stream.Write(body, 0, body.Length);
            stream.Flush();
        }
    }
}
