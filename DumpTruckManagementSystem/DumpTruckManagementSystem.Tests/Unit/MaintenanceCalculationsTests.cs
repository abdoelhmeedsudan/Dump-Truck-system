using DumpTruckManagementSystem.Application.Rules;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Shared.Exceptions;
using Xunit;

namespace DumpTruckManagementSystem.Tests.Unit
{
    public class MaintenanceCalculationsTests
    {
        private static readonly DateOnly D1 = new(2026, 3, 1);
        private static DateOnly Day(int d) => new(2026, 3, d);

        // ---------------------------------------------------------- DowntimeDays

        [Fact]
        public void Downtime_is_zero_when_truck_not_stopped()
            => Assert.Equal(0, MaintenanceCalculations.DowntimeDays(false, false, D1, Day(5), Day(10)));

        [Fact]
        public void Downtime_same_day_counts_as_one_day()
            => Assert.Equal(1, MaintenanceCalculations.DowntimeDays(true, false, D1, D1, Day(10)));

        [Fact]
        public void Downtime_is_inclusive_of_start_and_end()
            => Assert.Equal(3, MaintenanceCalculations.DowntimeDays(true, false, Day(1), Day(3), Day(10)));

        [Fact]
        public void Downtime_of_open_maintenance_runs_until_today()
            => Assert.Equal(10, MaintenanceCalculations.DowntimeDays(true, true, Day(1), null, Day(10)));

        [Fact]
        public void Downtime_is_unknown_for_old_completed_records_without_end_date()
            => Assert.Null(MaintenanceCalculations.DowntimeDays(true, false, D1, null, Day(10)));

        // ---------------------------------------------------------- DowntimeDaysInRange

        [Fact]
        public void Overlapping_periods_are_not_counted_twice()
        {
            var periods = new (DateOnly, DateOnly?)[] { (Day(1), Day(5)), (Day(3), Day(8)) };
            Assert.Equal(8, MaintenanceCalculations.DowntimeDaysInRange(periods, Day(1), Day(31), Day(31)));
        }

        [Fact]
        public void Adjacent_periods_merge_and_separate_periods_add_up()
        {
            var periods = new (DateOnly, DateOnly?)[] { (Day(1), Day(2)), (Day(3), Day(4)), (Day(10), Day(10)) };
            Assert.Equal(5, MaintenanceCalculations.DowntimeDaysInRange(periods, Day(1), Day(31), Day(31)));
        }

        [Fact]
        public void Periods_are_clipped_to_the_report_range()
        {
            var periods = new (DateOnly, DateOnly?)[] { (new DateOnly(2026, 2, 25), Day(3)) };
            Assert.Equal(3, MaintenanceCalculations.DowntimeDaysInRange(periods, Day(1), Day(31), Day(31)));
        }

        [Fact]
        public void Open_period_counts_until_today_inside_range()
        {
            var periods = new (DateOnly, DateOnly?)[] { (Day(20), null) };
            Assert.Equal(6, MaintenanceCalculations.DowntimeDaysInRange(periods, Day(1), Day(31), Day(25)));
        }

        [Fact]
        public void Period_outside_range_counts_zero()
        {
            var periods = new (DateOnly, DateOnly?)[] { (new DateOnly(2026, 1, 1), new DateOnly(2026, 1, 5)) };
            Assert.Equal(0, MaintenanceCalculations.DowntimeDaysInRange(periods, Day(1), Day(31), Day(31)));
        }

        // ---------------------------------------------------------- ResolveNew

        [Fact]
        public void New_maintenance_with_truck_stopped_defaults_to_open()
        {
            var (status, end) = MaintenanceWorkflow.ResolveNew(null, true, Day(1), null, Day(10));
            Assert.Equal(MaintenanceStatus.Open, status);
            Assert.Null(end);
        }

        [Fact]
        public void New_maintenance_without_stop_defaults_to_completed_same_day()
        {
            var (status, end) = MaintenanceWorkflow.ResolveNew(null, false, Day(1), null, Day(10));
            Assert.Equal(MaintenanceStatus.Completed, status);
            Assert.Equal(Day(1), end);
        }

        [Fact]
        public void Open_maintenance_cannot_have_end_date()
            => Assert.Throws<BusinessRuleException>(() =>
                MaintenanceWorkflow.ResolveNew(MaintenanceStatus.Open, true, Day(1), Day(2), Day(10)));

        [Fact]
        public void End_date_before_start_is_rejected()
            => Assert.Throws<BusinessRuleException>(() =>
                MaintenanceWorkflow.ResolveNew(MaintenanceStatus.Completed, true, Day(5), Day(4), Day(10)));

        [Fact]
        public void Future_start_or_end_date_is_rejected()
        {
            Assert.Throws<BusinessRuleException>(() => MaintenanceWorkflow.ResolveNew(null, true, Day(11), null, Day(10)));
            Assert.Throws<BusinessRuleException>(() =>
                MaintenanceWorkflow.ResolveNew(MaintenanceStatus.Completed, false, Day(1), Day(11), Day(10)));
        }

        [Fact]
        public void Invalid_status_value_is_rejected()
            => Assert.Throws<BusinessRuleException>(() =>
                MaintenanceWorkflow.ResolveNew((MaintenanceStatus)99, false, Day(1), null, Day(10)));
    }
}
