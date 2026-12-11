namespace DumpTruckManagementSystem.Application.Dtos.LookupDtos
{
    /// <summary>
    /// عنصر خفيف للقوائم المنسدلة.
    /// </summary>
    public class LookupItemDto
    {
        public Guid Id { get; set; }

        /// <summary>النص الظاهر في القائمة.</summary>
        public string Name { get; set; } = default!;

        /// <summary>هل يُسمح باختياره في سجل جديد (نشط / القلاب شغال).</summary>
        public bool IsActive { get; set; } = true;

        /// <summary>سبب عدم التفعيل إن وجد (مثال: تحت الصيانة).</summary>
        public string? Info { get; set; }

        /// <summary>معرف الأب للقوائم المتتالية (مثال: الوردية لسطر القلاب، الموقع للوردية).</summary>
        public Guid? ParentId { get; set; }
    }
}
