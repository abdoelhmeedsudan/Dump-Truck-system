namespace DumpTruckManagementSystem.Application.Rules
{
    /// <summary>حالة استحقاق الصيانة الدورية (مرتبة حسب الخطورة).</summary>
    public enum PreventiveStatus
    {
        /// <summary>لم يحن موعدها.</summary>
        Ok = 0,
        /// <summary>قريبة الاستحقاق (داخل فترة التنبيه المسبق).</summary>
        DueSoon = 1,
        /// <summary>مستحقة الآن (وصلت للموعد وما زالت ضمن فترة السماح).</summary>
        Due = 2,
        /// <summary>متأخرة (تجاوزت الموعد بأكثر من فترة السماح).</summary>
        Overdue = 3
    }

    public record PreventiveEvaluation(
        PreventiveStatus Status,
        DateOnly? DueDate,
        int? DaysRemaining,
        int TripsSince,
        int? TripsRemaining);

    /// <summary>
    /// حساب استحقاق الصيانة الدورية لقلاب ونوع صيانة (دالة نقية).
    ///
    /// الأيام:   المتبقي = (آخر صيانة + الفترة) - اليوم
    /// النقلات: المتبقي = الفترة - النقلات منذ آخر صيانة
    ///
    ///   المتبقي > حد التنبيه              → Ok
    ///   0 < المتبقي ≤ حد التنبيه          → DueSoon (قريبة)
    ///   -فترة السماح ≤ المتبقي ≤ 0        → Due     (مستحقة)
    ///   المتبقي < -فترة السماح            → Overdue (متأخرة)
    ///
    /// حد التنبيه وفترة السماح: 7 أيام للأيام، و10% من الفترة (نقلة واحدة على الأقل) للنقلات.
    /// عند تحديد الأيام والنقلات معاً تُعتمد الحالة الأخطر.
    /// </summary>
    public static class PreventiveMaintenanceCalculator
    {
        public const int WarningDays = 7;
        public const int GraceDays = 7;
        public const int TripsPercent = 10;

        public static int TripsWindow(int intervalTrips) => Math.Max(1, (int)Math.Ceiling(intervalTrips * TripsPercent / 100m));

        public static PreventiveEvaluation Evaluate(int? intervalDays, int? intervalTrips, DateOnly lastDone, int tripsSince, DateOnly today)
        {
            if (intervalDays is null or <= 0 && intervalTrips is null or <= 0)
                throw new ArgumentException("No preventive interval configured");

            var status = PreventiveStatus.Ok;
            DateOnly? dueDate = null;
            int? daysRemaining = null, tripsRemaining = null;

            if (intervalDays is > 0)
            {
                dueDate = lastDone.AddDays(intervalDays.Value);
                daysRemaining = dueDate.Value.DayNumber - today.DayNumber;
                status = Worst(status, Classify(daysRemaining.Value, WarningDays, GraceDays));
            }

            if (intervalTrips is > 0)
            {
                tripsRemaining = intervalTrips.Value - tripsSince;
                var window = TripsWindow(intervalTrips.Value);
                status = Worst(status, Classify(tripsRemaining.Value, window, window));
            }

            return new PreventiveEvaluation(status, dueDate, daysRemaining, tripsSince, tripsRemaining);
        }

        private static PreventiveStatus Classify(int remaining, int warning, int grace)
        {
            if (remaining > warning) return PreventiveStatus.Ok;
            if (remaining > 0) return PreventiveStatus.DueSoon;
            if (remaining >= -grace) return PreventiveStatus.Due;
            return PreventiveStatus.Overdue;
        }

        private static PreventiveStatus Worst(PreventiveStatus a, PreventiveStatus b) => a > b ? a : b;
    }
}
