using DumpTruckManagementSystem.Application.Rules;
using Xunit;

namespace DumpTruckManagementSystem.Tests.Unit
{
    public class PreventiveMaintenanceCalculatorTests
    {
        private static readonly DateOnly Today = new(2026, 6, 30);

        private static PreventiveStatus ByDays(int daysAgo, int interval = 30)
            => PreventiveMaintenanceCalculator.Evaluate(interval, null, Today.AddDays(-daysAgo), 0, Today).Status;

        private static PreventiveStatus ByTrips(int trips, int interval = 300)
            => PreventiveMaintenanceCalculator.Evaluate(null, interval, Today, trips, Today).Status;

        // ---------------------------------------------------------- days

        [Theory]
        [InlineData(10, PreventiveStatus.Ok)]       // 20 days left
        [InlineData(22, PreventiveStatus.Ok)]       // 8 days left (> warning 7)
        [InlineData(23, PreventiveStatus.DueSoon)]  // 7 days left
        [InlineData(29, PreventiveStatus.DueSoon)]  // 1 day left
        [InlineData(30, PreventiveStatus.Due)]      // due today
        [InlineData(37, PreventiveStatus.Due)]      // 7 days late (still within grace)
        [InlineData(38, PreventiveStatus.Overdue)]  // 8 days late
        public void Days_interval_status(int daysAgo, PreventiveStatus expected)
            => Assert.Equal(expected, ByDays(daysAgo));

        [Fact]
        public void Days_interval_reports_due_date_and_remaining()
        {
            var e = PreventiveMaintenanceCalculator.Evaluate(30, null, Today.AddDays(-10), 0, Today);
            Assert.Equal(Today.AddDays(20), e.DueDate);
            Assert.Equal(20, e.DaysRemaining);
            Assert.Null(e.TripsRemaining);
        }

        // ---------------------------------------------------------- trips (window = 10% of 300 = 30)

        [Theory]
        [InlineData(0, PreventiveStatus.Ok)]
        [InlineData(269, PreventiveStatus.Ok)]       // 31 left
        [InlineData(270, PreventiveStatus.DueSoon)]  // 30 left
        [InlineData(299, PreventiveStatus.DueSoon)]  // 1 left
        [InlineData(300, PreventiveStatus.Due)]      // reached
        [InlineData(330, PreventiveStatus.Due)]      // 30 over (within grace)
        [InlineData(331, PreventiveStatus.Overdue)]
        public void Trips_interval_status(int trips, PreventiveStatus expected)
            => Assert.Equal(expected, ByTrips(trips));

        [Fact]
        public void Trips_window_is_at_least_one_trip()
            => Assert.Equal(1, PreventiveMaintenanceCalculator.TripsWindow(5));

        // ---------------------------------------------------------- combined

        [Fact]
        public void Combined_interval_uses_the_worst_status()
        {
            // days fine (10 of 30) but trips overdue (400 of 300)
            var e = PreventiveMaintenanceCalculator.Evaluate(30, 300, Today.AddDays(-10), 400, Today);
            Assert.Equal(PreventiveStatus.Overdue, e.Status);
            Assert.Equal(20, e.DaysRemaining);
            Assert.Equal(-100, e.TripsRemaining);
        }

        [Fact]
        public void No_interval_is_not_evaluated()
            => Assert.Throws<ArgumentException>(() => PreventiveMaintenanceCalculator.Evaluate(null, null, Today, 0, Today));
    }
}
