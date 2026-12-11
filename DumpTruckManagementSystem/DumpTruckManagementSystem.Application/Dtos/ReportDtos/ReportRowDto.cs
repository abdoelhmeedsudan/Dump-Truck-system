namespace DumpTruckManagementSystem.Application.Dtos.ReportDtos
{
    /// <summary>
    /// سطر تقرير (لقلاب أو سائق أو موقع) خلال فترة.
    /// </summary>
    public class ReportRowDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = default!;

        /// <summary>عدد أيام العمل (ورديات مختلفة).</summary>
        public int WorkDays { get; set; }

        public int Trips { get; set; }
        public decimal Revenue { get; set; }

        /// <summary>مصاريف التشغيل اليومية (جاز، بنشر...).</summary>
        public decimal ShiftExpenses { get; set; }

        /// <summary>تكاليف الصيانة (للقلابات فقط).</summary>
        public decimal MaintenanceCost { get; set; }

        public decimal TotalExpenses => ShiftExpenses + MaintenanceCost;
        public decimal NetProfit => Revenue - TotalExpenses;
    }
}
