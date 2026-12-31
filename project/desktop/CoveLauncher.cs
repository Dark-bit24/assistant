using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("Cove")]
[assembly: System.Reflection.AssemblyDescription("Cove Personal Assistant Desktop App")]
[assembly: System.Reflection.AssemblyProduct("Cove")]
[assembly: System.Reflection.AssemblyCompany("Cove")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.0.0.0")]

namespace CoveDesktop
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string installDir = AppDomain.CurrentDomain.BaseDirectory;
            string configPath = Path.Combine(installDir, "cove.config");
            string appUrl = "http://127.0.0.1:5173";
            string projectDir = "";

            if (File.Exists(configPath))
            {
                string[] lines = File.ReadAllLines(configPath);
                foreach (string raw in lines)
                {
                    string line = raw.Trim();
                    if (line.StartsWith("url=", StringComparison.OrdinalIgnoreCase))
                        appUrl = line.Substring(4).Trim();
                    else if (line.StartsWith("projectDir=", StringComparison.OrdinalIgnoreCase))
                        projectDir = line.Substring(11).Trim();
                }
            }

            bool isLocal = appUrl.StartsWith("http://127.0.0.1", StringComparison.OrdinalIgnoreCase) ||
                           appUrl.StartsWith("http://localhost", StringComparison.OrdinalIgnoreCase);

            if (isLocal)
            {
                int frontendPort = 5173;
                try
                {
                    Uri u = new Uri(appUrl);
                    frontendPort = u.Port > 0 ? u.Port : 5173;
                }
                catch { }

                if (!IsPortOpen("127.0.0.1", frontendPort))
                {
                    if (!string.IsNullOrEmpty(projectDir) && Directory.Exists(Path.Combine(projectDir, "frontend")))
                    {
                        StartLocalServicesAndWait(projectDir, frontendPort, installDir);
                    }
                    else
                    {
                        MessageBox.Show(
                            "Cove's local server is not running at " + appUrl + ".\n\n" +
                            "Start the app with start-frontend.bat (inside the frontend folder), " +
                            "or re-run Cove-Setup.exe and select your Cove project folder.",
                            "Cove",
                            MessageBoxButtons.OK,
                            MessageBoxIcon.Information
                        );
                        return;
                    }
                }
                else if (!string.IsNullOrEmpty(projectDir) && !IsPortOpen("127.0.0.1", 8000))
                {
                    TryStartBackend(projectDir);
                }
            }

            LaunchStandaloneWindow(appUrl);
        }

        static bool IsPortOpen(string host, int port)
        {
            try
            {
                using (TcpClient client = new TcpClient())
                {
                    IAsyncResult res = client.BeginConnect(host, port, null, null);
                    bool ok = res.AsyncWaitHandle.WaitOne(TimeSpan.FromMilliseconds(350));
                    if (!ok) return false;
                    client.EndConnect(res);
                    return true;
                }
            }
            catch
            {
                return false;
            }
        }

        static void TryStartBackend(string projectDir)
        {
            try
            {
                string backendDir = Path.Combine(projectDir, "backend");
                string venvPy = Path.Combine(backendDir, ".venv", "Scripts", "python.exe");
                string serverPy = Path.Combine(backendDir, "server.py");
                if (File.Exists(venvPy) && File.Exists(serverPy))
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = venvPy;
                    psi.Arguments = "\"" + serverPy + "\" --no-reload";
                    psi.WorkingDirectory = backendDir;
                    psi.UseShellExecute = false;
                    psi.CreateNoWindow = true;
                    psi.WindowStyle = ProcessWindowStyle.Hidden;
                    Process.Start(psi);
                }
            }
            catch { }
        }

        static void StartLocalServicesAndWait(string projectDir, int frontendPort, string installDir)
        {
            if (!IsPortOpen("127.0.0.1", 8000))
            {
                TryStartBackend(projectDir);
            }

            try
            {
                string frontendDir = Path.Combine(projectDir, "frontend");
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = "cmd.exe";
                psi.Arguments = "/c npm run dev -- --host 127.0.0.1 --port " + frontendPort;
                psi.WorkingDirectory = frontendDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                Process.Start(psi);
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not start Cove frontend server:\n" + ex.Message, "Cove", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return;
            }

            Form splash = new Form();
            splash.Text = "Cove";
            splash.FormBorderStyle = FormBorderStyle.FixedDialog;
            splash.StartPosition = FormStartPosition.CenterScreen;
            splash.ClientSize = new Size(340, 120);
            splash.MaximizeBox = false;
            splash.MinimizeBox = false;
            splash.ControlBox = false;
            splash.BackColor = Color.White;

            string icoPath = Path.Combine(installDir, "Cove.ico");
            if (File.Exists(icoPath))
            {
                try { splash.Icon = new Icon(icoPath); } catch { }
            }

            Label title = new Label();
            title.Text = "Starting Cove...";
            title.Font = new Font("Segoe UI", 12, FontStyle.Bold);
            title.ForeColor = Color.FromArgb(0, 114, 199);
            title.Location = new Point(22, 24);
            title.AutoSize = true;
            splash.Controls.Add(title);

            Label sub = new Label();
            sub.Text = "Launching your workspace and reminders.";
            sub.Font = new Font("Segoe UI", 9);
            sub.ForeColor = Color.FromArgb(75, 85, 99);
            sub.Location = new Point(24, 52);
            sub.AutoSize = true;
            splash.Controls.Add(sub);

            ProgressBar bar = new ProgressBar();
            bar.Style = ProgressBarStyle.Marquee;
            bar.MarqueeAnimationSpeed = 25;
            bar.Location = new Point(24, 80);
            bar.Size = new Size(292, 16);
            splash.Controls.Add(bar);

            bool ready = false;
            Thread waiter = new Thread(delegate()
            {
                for (int i = 0; i < 60; i++)
                {
                    if (IsPortOpen("127.0.0.1", frontendPort))
                    {
                        ready = true;
                        break;
                    }
                    Thread.Sleep(300);
                }
                try
                {
                    if (splash.IsHandleCreated)
                        splash.Invoke(new MethodInvoker(delegate() { splash.Close(); }));
                }
                catch { }
            });
            waiter.IsBackground = true;
            waiter.Start();
            Application.Run(splash);

            if (!ready)
            {
                MessageBox.Show(
                    "Cove took too long to start on port " + frontendPort + ".\n" +
                    "Check that Node.js dependencies are installed in:\n" + Path.Combine(projectDir, "frontend"),
                    "Cove",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
            }
        }

        static string FindBrowser()
        {
            string[] candidates = new string[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe")
            };
            foreach (string path in candidates)
            {
                if (File.Exists(path)) return path;
            }
            return null;
        }

        static void LaunchStandaloneWindow(string appUrl)
        {
            string browser = FindBrowser();
            if (!string.IsNullOrEmpty(browser))
            {
                string profileDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Cove", "Profile");
                try { Directory.CreateDirectory(profileDir); } catch { }

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = browser;
                psi.Arguments = "--app=\"" + appUrl + "\" --window-size=1280,820 --no-first-run --disable-sync --user-data-dir=\"" + profileDir + "\"";
                psi.UseShellExecute = false;
                Process.Start(psi);
                return;
            }

            // Fallback to default system browser
            ProcessStartInfo fallback = new ProcessStartInfo();
            fallback.FileName = appUrl;
            fallback.UseShellExecute = true;
            Process.Start(fallback);
        }
    }
}
