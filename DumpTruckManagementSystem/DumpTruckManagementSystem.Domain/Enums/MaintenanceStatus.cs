namespace DumpTruckManagementSystem.Domain.Enums
{
    /// <summary>
    /// حالة سجل الصيانة.
    /// </summary>
    public enum MaintenanceStatus
    {
        /// <summary>مفتوحة: الصيانة جارية ولم تنتهِ بعد.</summary>
        Open = 1,

        /// <summary>مكتملة: انتهت الصيانة (القيمة الافتراضية للسجلات القديمة).</summary>
        Completed = 2
    }
}
