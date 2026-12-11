namespace DumpTruckManagementSystem.Application.Rules
{
    /// <summary>
    /// حسابات الصيانة (دوال نقية بدون قاعدة بيانات لتسهيل الاختبار).
    /// </summary>
    public static class MaintenanceCalculations
    {
        /// <summary>
        /// أيام التوقف لسجل صيانة واحد (شاملة يوم البداية ويوم النهاية).
        /// - الصيانة المفتوحة: حتى اليوم.
        /// - صيانة مكتملة بدون تاريخ انتهاء (سجلات قديمة): غير معروف → null.
        /// - القلاب غير متوقف: 0.
        /// مثال: بدأت 1 وانتهت 1 → يوم واحد. بدأت 1 وانتهت 3 → 3 أيام.
        /// </summary>
        public static int? DowntimeDays(bool truckStopped, bool isOpen, DateOnly start, DateOnly? end, DateOnly today)
        {
            if (!truckStopped) return 0;

            var last = isOpen ? today : end;
            if (last == null) return null;
            if (last.Value < start) return 0;

            return last.Value.DayNumber - start.DayNumber + 1;
        }

        /// <summary>
        /// إجمالي أيام التوقف الفعلية لقلاب خلال فترة [from, to]، مع دمج الفترات المتداخلة
        /// (صيانتان مفتوحتان في نفس الوقت لا تُحسبان مرتين).
        /// periods: (البداية، النهاية) حيث النهاية null = ما زالت مفتوحة حتى اليوم.
        /// </summary>
        public static int DowntimeDaysInRange(IEnumerable<(DateOnly Start, DateOnly? End)> periods, DateOnly from, DateOnly to, DateOnly today)
        {
            var clipped = periods
                .Select(p => (Start: Max(p.Start, from), End: Min(p.End ?? today, to)))
                .Where(p => p.Start <= p.End)
                .OrderBy(p => p.Start)
                .ToList();

            var total = 0;
            DateOnly? curStart = null, curEnd = null;

            foreach (var (s, e) in clipped)
            {
                if (curEnd == null || s.DayNumber > curEnd.Value.DayNumber + 1)
                {
                    if (curEnd != null) total += curEnd.Value.DayNumber - curStart!.Value.DayNumber + 1;
                    curStart = s;
                    curEnd = e;
                }
                else if (e > curEnd)
                {
                    curEnd = e;
                }
            }

            if (curEnd != null) total += curEnd.Value.DayNumber - curStart!.Value.DayNumber + 1;
            return total;
        }

        private static DateOnly Max(DateOnly a, DateOnly b) => a > b ? a : b;
        private static DateOnly Min(DateOnly a, DateOnly b) => a < b ? a : b;
    }
}
