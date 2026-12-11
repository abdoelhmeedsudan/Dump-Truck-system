namespace DumpTruckManagementSystem.Application.Dtos.DailyShiftDtos
{
    /// <summary>
    /// وردية يوم كاملة (رأس الوردية + سطر لكل قلاب + مصاريف كل سطر) لإدخالها دفعة واحدة.
    /// </summary>
    public class DailyShiftDto
    {
        /// <summary>معرف الوردية إن كانت موجودة (للقراءة فقط؛ الحفظ يعتمد على التاريخ + الموقع).</summary>
        public Guid? ShiftId { get; set; }
        public DateOnly ShiftDate { get; set; }
        public Guid SiteId { get; set; }
        public string? Notes { get; set; }
        public List<DailyShiftRowDto> Rows { get; set; } = new();
    }

    public class DailyShiftRowDto
    {
        /// <summary>معرف سطر التشغيل إن كان محفوظاً (للقراءة فقط).</summary>
        public Guid? EntryId { get; set; }
        public Guid DumpTruckId { get; set; }
        public Guid? DriverId { get; set; }
        public int TripsCount { get; set; }
        public decimal? TripUnitPrice { get; set; }
        public string? Notes { get; set; }

        /// <summary>مبلغ واحد لكل نوع مصروف (مجموع المصاريف من نفس النوع).</summary>
        public List<DailyShiftExpenseDto> Expenses { get; set; } = new();
    }

    public class DailyShiftExpenseDto
    {
        public Guid ExpenseTypeId { get; set; }
        public decimal Amount { get; set; }
    }
}
