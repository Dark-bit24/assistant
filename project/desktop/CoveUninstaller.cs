using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: System.Reflection.AssemblyTitle("Uninstall Cove")]
[assembly: System.Reflection.AssemblyDescription("Uninstall Cove Desktop App")]
[assembly: System.Reflection.AssemblyProduct("Cove")]
[assembly: System.Reflection.AssemblyCompany("Cove")]
[assembly: System.Reflection.AssemblyVersion("1.0.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("1.0.0.0")]

namespace CoveUninstaller
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            DialogResult confirm = MessageBox.Show(
                "Are you sure you want to uninstall Cove from this computer?\n\n" +
                "Your personal tasks, notes, and settings inside the app profile will be kept safe unless you delete them manually.",
                "Uninstall Cove",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question
            );
            if (confirm != DialogResult.Yes) return;

            string installDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/');

            TryDelete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Cove.lnk"));
            TryDelete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Cove.lnk"));

            try
            {
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Cove", false);
            }
            catch { }

            MessageBox.Show("Cove has been uninstalled.", "Uninstall Cove", MessageBoxButtons.OK, MessageBoxIcon.Information);

            // Remove the install folder after this process exits
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = "cmd.exe";
                psi.Arguments = "/c ping 127.0.0.1 -n 2 > nul & rmdir /s /q \"" + installDir + "\"";
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                Process.Start(psi);
            }
            catch { }
        }

        static void TryDelete(string path)
        {
            try
            {
                if (File.Exists(path)) File.Delete(path);
            }
            catch { }
        }
    }
}
