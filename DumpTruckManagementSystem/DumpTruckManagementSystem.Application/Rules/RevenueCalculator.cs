using DumpTruckManagementSystem.Persistence.Contexts;
using Microsoft.EntityFrameworkCore;

namespace DumpTruckManagementSystem.Application.Rules
{
    /// <summary>
    /// حساب إيراد سطر التشغيل: TripsCount × (TripUnitPrice إن وُجد، وإلا سعر الموقع الساري في تاريخ الوردية).
    /// يحمّل جدول الأسعار مرة واحدة بدل استعلام لكل سطر.
    /// </summary>
    public class RevenueCalculator
    {
        private readonly Dictionary<Guid, List<(DateOnly From, decimal Rate)>> _ratesBySite;

        private RevenueCalculator(Dictionary<Guid, List<(DateOnly From, decimal Rate)>> ratesBySite)
        {
            _ratesBySite = ratesBySite;
        }

        public static async Task<RevenueCalculator> LoadAsync(AppDbContext db, CancellationToken ct)
        {
            var rates = await db.RevenueRates.AsNoTracking()
                .Select(x => new { x.SiteId, x.EffectiveFrom, x.RatePerTrip })
                .ToListAsync(ct);

            var bySite = rates
                .GroupBy(x => x.SiteId)
                .ToDictionary(
                    g => g.Key,
                    g => g.OrderByDescending(x => x.EffectiveFrom).Select(x => (x.EffectiveFrom, x.RatePerTrip)).ToList());

            return new RevenueCalculator(bySite);
        }

        /// <summary>سعر النقلة الساري لموقع في تاريخ معين (0 إن لم يوجد سعر).</summary>
        public decimal RateFor(Guid siteId, DateOnly date)
        {
            if (!_ratesBySite.TryGetValue(siteId, out var list)) return 0;
            foreach (var (from, rate) in list)
                if (from <= date) return rate;
            return 0;
        }

        public decimal Revenue(int tripsCount, decimal? tripUnitPrice, Guid siteId, DateOnly shiftDate)
            => tripsCount * (tripUnitPrice ?? RateFor(siteId, shiftDate));
    }
}
