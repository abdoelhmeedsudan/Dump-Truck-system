namespace DumpTruckManagementSystem.Application.Dtos.ReportDtos
{
    /// <summary>
    /// تقرير الصيانة لفترة: حسب القلاب، حسب النوع، حسب الورشة.
    /// التكاليف: سجلات بدأت داخل الفترة. أيام التوقف: الجزء الواقع داخل الفترة من كل توقف (بدون تكرار التداخل).
    /// </summary>
    public class MaintenanceReportDto
    {
        public DateOnly From { get; set; }
        public DateOnly To { get; set; }
        public List<MaintenanceByTruckDto> ByTruck { get; set; } = new();
        public List<MaintenanceByTypeDto> ByType { get; set; } = new();
        public List<MaintenanceByWorkshopDto> ByWorkshop { get; set; } = new();
    }

    public class MaintenanceByTruckDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = default!;
        public int Count { get; set; }
        public decimal PartsCost { get; set; }
        public decimal LaborCost { get; set; }
        public decimal TotalCost { get; set; }

        /// <summary>النقلات الفعلية للقلاب في الفترة.</summary>
        public int Trips { get; set; }

        /// <summary>تكلفة الصيانة لكل نقلة (null إذا لم تكن هناك نقلات).</summary>
        public decimal? CostPerTrip { get; set; }

        /// <summary>أيام التوقف الفعلية داخل الفترة.</summary>
        public int DowntimeDays { get; set; }

        /// <summary>عدد الصيانات المفتوحة حالياً لهذا القلاب.</summary>
        public int OpenCount { get; set; }
    }

    public class MaintenanceByTypeDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = default!;
        public int Count { get; set; }
        public decimal PartsCost { get; set; }
        public decimal LaborCost { get; set; }
        public decimal TotalCost { get; set; }
        public decimal AverageCost { get; set; }
    }

    public class MaintenanceByWorkshopDto
    {
        public string Name { get; set; } = default!;
        public int Count { get; set; }
        public decimal TotalCost { get; set; }
        public decimal AverageCost { get; set; }
    }
}
