$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class ReviewPresence {
    [StructLayout(LayoutKind.Sequential)]
    struct InputInfo { public uint size, tick; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref InputInfo info);
    [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint action, uint param, out int value, uint flags);
    [DllImport("user32.dll")] static extern IntPtr OpenInputDesktop(uint flags, bool inherit, uint access);
    [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr desktop);
    [DllImport("user32.dll")] static extern bool GetUserObjectInformation(IntPtr obj, int index, StringBuilder value, int size, out int needed);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr window);
    [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr window, IntPtr dc);
    [DllImport("gdi32.dll")] static extern bool StretchBlt(IntPtr dest, int x, int y, int width, int height,
        IntPtr src, int left, int top, int srcWidth, int srcHeight, uint operation);
    [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr dc, int mode);
    static int[] prior;
    static bool Blocked() {
        int saver;
        if (SystemParametersInfo(0x0072, 0, out saver, 0) && saver != 0) return true;
        IntPtr desktop = OpenInputDesktop(0, false, 1);
        if (desktop == IntPtr.Zero) return true;
        try {
            int needed;
            var name = new StringBuilder(128);
            return !GetUserObjectInformation(desktop, 2, name, name.Capacity, out needed)
                || !String.Equals(name.ToString(), "Default", StringComparison.OrdinalIgnoreCase);
        } finally { CloseDesktop(desktop); }
    }
    static bool Motion() {
        const int width = 64, height = 36;
        using (var frame = new Bitmap(width, height)) {
            using (var graphics = Graphics.FromImage(frame)) {
                IntPtr source = GetDC(IntPtr.Zero);
                if (source == IntPtr.Zero) return false;
                IntPtr target = graphics.GetHdc();
                try {
                    SetStretchBltMode(target, 3);
                    if (!StretchBlt(target, 0, 0, width, height, source, GetSystemMetrics(76),
                        GetSystemMetrics(77), GetSystemMetrics(78), GetSystemMetrics(79), 0x00CC0020)) return false;
                } finally { graphics.ReleaseHdc(target); ReleaseDC(IntPtr.Zero, source); }
            }
            var current = new int[width * height];
            int changed = 0;
            for (int index = 0; index < current.Length; index++) {
                Color pixel = frame.GetPixel(index % width, index / width);
                current[index] = (pixel.R * 3 + pixel.G * 6 + pixel.B) / 10;
                if (prior != null && Math.Abs(current[index] - prior[index]) >= 12) changed++;
            }
            prior = current;
            return changed >= 12;
        }
    }
    public static void Observe(bool once) {
        if (!once && Console.IsInputRedirected) {
            var guard = new Thread(() => { try { Console.ReadLine(); } finally { Environment.Exit(0); } });
            guard.IsBackground = true;
            guard.Start();
        }
        do {
            bool blocked = Blocked();
            InputInfo info = new InputInfo { size = 8 };
            uint idle = GetLastInputInfo(ref info) ? unchecked((uint)Environment.TickCount - info.tick) : UInt32.MaxValue;
            bool motion = false;
            if (blocked || idle < 3000) prior = null;
            else { try { motion = Motion(); } catch { prior = null; } }
            Console.WriteLine("{0},{1},{2}", idle, blocked ? 1 : 0, motion ? 1 : 0);
            if (once) return;
            Thread.Sleep(2000);
        } while (true);
    }
}
'@
[ReviewPresence]::Observe($args -contains '-Once')
