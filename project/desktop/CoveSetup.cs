using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Cove Setup")]
[assembly: AssemblyDescription("Cove Personal Assistant Installer for Windows")]
[assembly: AssemblyProduct("Cove")]
[assembly: AssemblyCompany("Cove")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace CoveSetup
{
    public class SetupForm : Form
    {
        private TextBox txtInstallDir;
        private TextBox txtAppUrl;
        private TextBox txtProjectDir;
        private CheckBox chkDesktop;
        private CheckBox chkStartMenu;
        private CheckBox chkLaunch;
        private ProgressBar progressBar;
        private Label lblStatus;
        private Button btnInstall;
        private Button btnCancel;

        public SetupForm()
        {
            this.Text = "Cove Setup";
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.StartPosition = FormStartPosition.CenterScreen;
            this.ClientSize = new Size(500, 420);
            this.MaximizeBox = false;
            this.BackColor = Color.White;
            this.Font = new Font("Segoe UI", 9);

            try
            {
                Stream icoStream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Cove.ico");
                if (icoStream != null) this.Icon = new Icon(icoStream);
            }
            catch { }

            // Header banner
            Panel header = new Panel();
            header.Dock = DockStyle.Top;
            header.Height = 76;
            header.BackColor = Color.FromArgb(0, 114, 199);
            this.Controls.Add(header);

            Label lblTitle = new Label();
            lblTitle.Text = "Install Cove for Windows";
            lblTitle.Font = new Font("Segoe UI", 15, FontStyle.Bold);
            lblTitle.ForeColor = Color.White;
            lblTitle.Location = new Point(24, 16);
            lblTitle.AutoSize = true;
            header.Controls.Add(lblTitle);

            Label lblSub = new Label();
            lblSub.Text = "Version 1.0.0 — Personal life assistant in a standalone desktop window";
            lblSub.Font = new Font("Segoe UI", 9);
            lblSub.ForeColor = Color.FromArgb(224, 239, 254);
            lblSub.Location = new Point(26, 46);
            lblSub.AutoSize = true;
            header.Controls.Add(lblSub);

            int y = 96;

            // Install folder
            Label l1 = new Label();
            l1.Text = "Install location:";
            l1.Font = new Font("Segoe UI", 9, FontStyle.Bold);
            l1.ForeColor = Color.FromArgb(31, 41, 55);
            l1.Location = new Point(24, y);
            l1.AutoSize = true;
            this.Controls.Add(l1);
            y += 22;

            txtInstallDir = new TextBox();
            txtInstallDir.Text = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Cove");
            txtInstallDir.Location = new Point(24, y);
            txtInstallDir.Size = new Size(370, 25);
            this.Controls.Add(txtInstallDir);

            Button btnBrowseInstall = new Button();
            btnBrowseInstall.Text = "Browse...";
            btnBrowseInstall.Location = new Point(402, y - 1);
            btnBrowseInstall.Size = new Size(74, 26);
            btnBrowseInstall.Click += delegate
            {
                using (FolderBrowserDialog fbd = new FolderBrowserDialog())
                {
                    fbd.SelectedPath = txtInstallDir.Text;
                    if (fbd.ShowDialog() == DialogResult.OK)
                        txtInstallDir.Text = fbd.SelectedPath;
                }
            };
            this.Controls.Add(btnBrowseInstall);
            y += 38;

            // App URL
            Label l2 = new Label();
            l2.Text = "App URL (keep default for local Cove, or enter your hosted URL):";
            l2.Font = new Font("Segoe UI", 9, FontStyle.Bold);
            l2.ForeColor = Color.FromArgb(31, 41, 55);
            l2.Location = new Point(24, y);
            l2.AutoSize = true;
            this.Controls.Add(l2);
            y += 22;

            txtAppUrl = new TextBox();
            txtAppUrl.Text = "http://127.0.0.1:5173";
            txtAppUrl.Location = new Point(24, y);
            txtAppUrl.Size = new Size(452, 25);
            this.Controls.Add(txtAppUrl);
            y += 38;

            // Optional local project folder
            Label l3 = new Label();
            l3.Text = "Local Cove project folder (optional — auto-starts the server when opened):";
            l3.Font = new Font("Segoe UI", 9, FontStyle.Bold);
            l3.ForeColor = Color.FromArgb(31, 41, 55);
            l3.Location = new Point(24, y);
            l3.AutoSize = true;
            this.Controls.Add(l3);
            y += 22;

            txtProjectDir = new TextBox();
            txtProjectDir.Text = DetectProjectFolder();
            txtProjectDir.Location = new Point(24, y);
            txtProjectDir.Size = new Size(370, 25);
            this.Controls.Add(txtProjectDir);

            Button btnBrowseProj = new Button();
            btnBrowseProj.Text = "Browse...";
            btnBrowseProj.Location = new Point(402, y - 1);
            btnBrowseProj.Size = new Size(74, 26);
            btnBrowseProj.Click += delegate
            {
                using (FolderBrowserDialog fbd = new FolderBrowserDialog())
                {
                    if (Directory.Exists(txtProjectDir.Text)) fbd.SelectedPath = txtProjectDir.Text;
                    if (fbd.ShowDialog() == DialogResult.OK)
                        txtProjectDir.Text = fbd.SelectedPath;
                }
            };
            this.Controls.Add(btnBrowseProj);
            y += 38;

            chkDesktop = new CheckBox();
            chkDesktop.Text = "Create a Desktop shortcut";
            chkDesktop.Checked = true;
            chkDesktop.Location = new Point(24, y);
            chkDesktop.AutoSize = true;
            this.Controls.Add(chkDesktop);
            y += 24;

            chkStartMenu = new CheckBox();
            chkStartMenu.Text = "Add Cove to the Start Menu";
            chkStartMenu.Checked = true;
            chkStartMenu.Location = new Point(24, y);
            chkStartMenu.AutoSize = true;
            this.Controls.Add(chkStartMenu);
            y += 24;

            chkLaunch = new CheckBox();
            chkLaunch.Text = "Launch Cove after installation finishes";
            chkLaunch.Checked = true;
            chkLaunch.Location = new Point(24, y);
            chkLaunch.AutoSize = true;
            this.Controls.Add(chkLaunch);
            y += 32;

            progressBar = new ProgressBar();
            progressBar.Location = new Point(24, y);
            progressBar.Size = new Size(452, 16);
            progressBar.Minimum = 0;
            progressBar.Maximum = 100;
            this.Controls.Add(progressBar);
            y += 22;

            lblStatus = new Label();
            lblStatus.Text = "Ready to install. No administrator rights required.";
            lblStatus.ForeColor = Color.FromArgb(107, 114, 128);
            lblStatus.Location = new Point(24, y);
            lblStatus.Size = new Size(270, 22);
            this.Controls.Add(lblStatus);

            btnCancel = new Button();
            btnCancel.Text = "Cancel";
            btnCancel.Location = new Point(304, y - 4);
            btnCancel.Size = new Size(80, 28);
            btnCancel.Click += delegate { this.Close(); };
            this.Controls.Add(btnCancel);

            btnInstall = new Button();
            btnInstall.Text = "Install";
            btnInstall.BackColor = Color.FromArgb(0, 114, 199);
            btnInstall.ForeColor = Color.White;
            btnInstall.FlatStyle = FlatStyle.Flat;
            btnInstall.FlatAppearance.BorderSize = 0;
            btnInstall.Location = new Point(392, y - 4);
            btnInstall.Size = new Size(84, 28);
            btnInstall.Click += OnInstallClick;
            this.Controls.Add(btnInstall);
        }

        private string DetectProjectFolder()
        {
            string[] candidates = new string[]
            {
                Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", "..")),
                Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..")),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "assistant ai", "project")
            };
            foreach (string c in candidates)
            {
                try
                {
                    if (File.Exists(Path.Combine(c, "frontend", "package.json")))
                        return c;
                }
                catch { }
            }
            return "";
        }

        private void OnInstallClick(object sender, EventArgs e)
        {
            string installDir = txtInstallDir.Text.Trim();
            string appUrl = txtAppUrl.Text.Trim();
            string projectDir = txtProjectDir.Text.Trim();

            if (string.IsNullOrEmpty(installDir))
            {
                MessageBox.Show("Please select an installation folder.", "Cove Setup", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            if (string.IsNullOrEmpty(appUrl))
            {
                appUrl = "http://127.0.0.1:5173";
            }

            btnInstall.Enabled = false;
            btnCancel.Enabled = false;

            try
            {
                SetStatus("Creating installation folder...", 15);
                Directory.CreateDirectory(installDir);

                SetStatus("Installing Cove desktop launcher...", 35);
                ExtractResource("Cove.exe", Path.Combine(installDir, "Cove.exe"));

                SetStatus("Installing uninstaller and icons...", 55);
                ExtractResource("Uninstall-Cove.exe", Path.Combine(installDir, "Uninstall-Cove.exe"));
                ExtractResource("Cove.ico", Path.Combine(installDir, "Cove.ico"));

                string configContent = "url=" + appUrl + Environment.NewLine + "projectDir=" + projectDir + Environment.NewLine;
                File.WriteAllText(Path.Combine(installDir, "cove.config"), configContent);

                SetStatus("Creating shortcuts...", 75);
                string exePath = Path.Combine(installDir, "Cove.exe");
                string icoPath = Path.Combine(installDir, "Cove.ico");

                if (chkDesktop.Checked)
                {
                    string desktopLnk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Cove.lnk");
                    CreateShortcut(desktopLnk, exePath, installDir, icoPath, "Cove Personal Assistant");
                }
                if (chkStartMenu.Checked)
                {
                    string startLnk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Cove.lnk");
                    CreateShortcut(startLnk, exePath, installDir, icoPath, "Cove Personal Assistant");
                }

                SetStatus("Registering Cove in Windows Apps...", 90);
                RegisterUninstaller(installDir, exePath, Path.Combine(installDir, "Uninstall-Cove.exe"), icoPath);

                SetStatus("Installation complete!", 100);
                if (chkLaunch.Checked)
                {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = exePath;
                    psi.WorkingDirectory = installDir;
                    psi.UseShellExecute = true;
                    Process.Start(psi);
                }
                else
                {
                    MessageBox.Show("Cove has been installed successfully to:\n" + installDir, "Cove Setup", MessageBoxButtons.OK, MessageBoxIcon.Information);
                }
                this.Close();
            }
            catch (Exception ex)
            {
                btnInstall.Enabled = true;
                btnCancel.Enabled = true;
                SetStatus("Installation failed.", 0);
                MessageBox.Show("Could not install Cove:\n" + ex.Message, "Cove Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void SetStatus(string text, int pct)
        {
            lblStatus.Text = text;
            progressBar.Value = pct;
            Application.DoEvents();
        }

        private static void ExtractResource(string name, string outputPath)
        {
            Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
            if (s == null) throw new InvalidOperationException("Missing embedded installer file: " + name);
            using (s)
            using (FileStream fs = File.Create(outputPath))
            {
                s.CopyTo(fs);
            }
        }

        private static void CreateShortcut(string shortcutPath, string targetPath, string workingDir, string iconPath, string description)
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) return;
            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { shortcutPath });
            Type scType = shortcut.GetType();
            scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { targetPath });
            scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workingDir });
            scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { iconPath + ",0" });
            scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { description });
            scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }

        private static void RegisterUninstaller(string installDir, string exePath, string uninstallPath, string iconPath)
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Cove"))
            {
                if (key == null) return;
                key.SetValue("DisplayName", "Cove");
                key.SetValue("DisplayVersion", "1.0.0");
                key.SetValue("Publisher", "Cove");
                key.SetValue("InstallLocation", installDir);
                key.SetValue("DisplayIcon", iconPath);
                key.SetValue("UninstallString", "\"" + uninstallPath + "\"");
                key.SetValue("QuietUninstallString", "\"" + uninstallPath + "\"");
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                key.SetValue("EstimatedSize", 1200, RegistryValueKind.DWord);
            }
        }
    }

    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm());
        }
    }
}
