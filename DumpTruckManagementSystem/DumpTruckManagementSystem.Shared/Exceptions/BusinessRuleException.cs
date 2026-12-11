namespace DumpTruckManagementSystem.Shared.Exceptions
{
    /// <summary>
    /// يُرمى عند مخالفة قاعدة من قواعد العمل (تكرار، حالة غير مسموحة، ارتباطات...).
    /// يتحول في الـ API إلى 400 BadRequest مع الرسالة كما هي.
    /// </summary>
    public class BusinessRuleException : Exception
    {
        public BusinessRuleException(string message) : base(message)
        {
        }
    }
}
