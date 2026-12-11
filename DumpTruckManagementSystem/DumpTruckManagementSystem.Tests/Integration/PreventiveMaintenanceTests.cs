using DumpTruckManagementSystem.Application.Dtos.MaintenanceTypeDtos;
using DumpTruckManagementSystem.Application.Features.DashboardFeature.Queries.Handler;
using DumpTruckManagementSystem.Application.Features.DashboardFeature.Queries.Query;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Queries.Preventive;
using DumpTruckManagementSystem.Application.Features.MaintenanceTypeFeature.Commands.Create;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Tests.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace DumpTruckManagementSystem.Tests.Integration
{
    /// <summary>
    /// المرحلة الثانية: الصيانة الوقائية (الاستحقاق حسب الأيام/النقلات الفعلية والتنبيهات).
    /// </summary>
    public class PreventiveMaintenanceTests : IDisposable
    {
        private readonly TestDb _db = new();
        private static DateOnly Today => TestDb.Today;

        public void Dispose() => _db.Dispose();

        private async Task<List<Application.Dtos.MaintenanceRecordDtos.PreventiveMaintenanceItemDto>> Evaluate(bool onlyAlerts = false)
            => (await new GetPreventiveMaintenanceQueryHandler(_db.Context)
                .Handle(new GetPreventiveMaintenanceQuery(onlyAlerts), CancellationToken.None)).Data!;

        [Fact]
        public async Task Types_without_interval_produce_no_items_or_alerts()
        {
            var truck = _db.AddTruck(createdAt: DateTime.Now.AddYears(-2));
            _db.AddMaintenanceType("كهرباء"); // no schedule

            Assert.Empty(await Evaluate());

            var dashboard = await new GetDashboardQueryHandler(_db.Context).Handle(new GetDashboardQuery(), CancellationToken.None);
            Assert.DoesNotContain(dashboard.Data!.Alerts, a => a.Type == "preventive");
        }

        [Fact]
        public async Task Due_date_is_based_on_last_completed_maintenance_end_date()
        {
            var truck = _db.AddTruck();
            var oil = _db.AddMaintenanceType("تغيير زيت", intervalDays: 30);
            _db.AddMaintenance(truck.Id, oil.Id, Today.AddDays(-60), Today.AddDays(-58));              // older
            _db.AddMaintenance(truck.Id, oil.Id, Today.AddDays(-12), Today.AddDays(-10));              // latest end = -10

            var item = Assert.Single(await Evaluate());

            Assert.False(item.NoHistory);
            Assert.Equal(Today.AddDays(-10), item.LastDoneDate);
            Assert.Equal(Today.AddDays(20), item.DueDate);
            Assert.Equal("Ok", item.Status);
        }

        [Fact]
        public async Task Open_maintenance_does_not_reset_the_schedule_and_suppresses_the_item()
        {
            var truck = _db.AddTruck();
            var oil = _db.AddMaintenanceType("تغيير زيت", intervalDays: 30);
            _db.AddMaintenance(truck.Id, oil.Id, Today.AddDays(-40), Today.AddDays(-40));
            _db.AddMaintenance(truck.Id, oil.Id, Today.AddDays(-1), null, MaintenanceStatus.Open);

            Assert.Empty(await Evaluate()); // in progress → no alert
        }

        [Fact]
        public async Task Trips_are_counted_from_real_shift_entries_after_last_maintenance()
        {
            var truck = _db.AddTruck();
            var site = _db.AddSite();
            var oil = _db.AddMaintenanceType("تغيير زيت", intervalTrips: 100);
            _db.AddMaintenance(truck.Id, oil.Id, Today.AddDays(-10), Today.AddDays(-10));

            _db.AddTrips(truck.Id, site.Id, Today.AddDays(-12), 500); // before maintenance → ignored
            _db.AddTrips(truck.Id, site.Id, Today.AddDays(-10), 500); // same day as maintenance → ignored
            _db.AddTrips(truck.Id, site.Id, Today.AddDays(-5), 50);
            _db.AddTrips(truck.Id, site.Id, Today.AddDays(-1), 45);   // 95 since → 5 left (window 10) → DueSoon

            var item = Assert.Single(await Evaluate());
            Assert.Equal(95, item.TripsSince);
            Assert.Equal(5, item.TripsRemaining);
            Assert.Equal("DueSoon", item.Status);
        }

        [Fact]
        public async Task Due_soon_due_and_overdue_produce_matching_dashboard_alerts()
        {
            var soon = _db.AddTruck("DT-SOON");
            var due = _db.AddTruck("DT-DUE");
            var late = _db.AddTruck("DT-LATE");
            var ok = _db.AddTruck("DT-OK");
            var oil = _db.AddMaintenanceType("تغيير زيت", intervalDays: 30);

            _db.AddMaintenance(soon.Id, oil.Id, Today.AddDays(-25), Today.AddDays(-25)); // 5 left
            _db.AddMaintenance(due.Id, oil.Id, Today.AddDays(-31), Today.AddDays(-31));  // 1 late
            _db.AddMaintenance(late.Id, oil.Id, Today.AddDays(-50), Today.AddDays(-50)); // 20 late
            _db.AddMaintenance(ok.Id, oil.Id, Today.AddDays(-5), Today.AddDays(-5));

            var alerts = await Evaluate(onlyAlerts: true);
            Assert.Equal(3, alerts.Count);
            Assert.Equal("Overdue", alerts[0].Status); // most severe first
            Assert.Equal("DT-LATE", alerts[0].TruckNumber);

            var dashboard = await new GetDashboardQueryHandler(_db.Context).Handle(new GetDashboardQuery(), CancellationToken.None);
            var preventive = dashboard.Data!.Alerts.Where(a => a.Type == "preventive").ToList();

            Assert.Contains(preventive, a => a.Level == "danger" && a.Title.Contains("متأخرة") && a.Message.Contains("DT-LATE"));
            Assert.Contains(preventive, a => a.Level == "warning" && a.Title.Contains("مستحقة") && a.Message.Contains("DT-DUE"));
            Assert.Contains(preventive, a => a.Level == "info" && a.Title.Contains("قريبة") && a.Message.Contains("DT-SOON"));
            Assert.DoesNotContain(preventive, a => a.Message.Contains("DT-OK"));
        }

        [Fact]
        public async Task Without_history_the_truck_creation_date_is_the_baseline()
        {
            _db.AddTruck(createdAt: DateTime.Now.AddDays(-45));
            _db.AddMaintenanceType("تغيير زيت", intervalDays: 30);

            var item = Assert.Single(await Evaluate());
            Assert.True(item.NoHistory);
            Assert.Equal("Overdue", item.Status); // 15 days past due
        }

        [Fact]
        public async Task Inactive_trucks_and_inactive_types_are_excluded()
        {
            _db.AddTruck("DT-OFF", DumpTruckStatus.Inactive, DateTime.Now.AddYears(-1));
            _db.AddMaintenanceType("قديم", intervalDays: 30, isActive: false);
            var active = _db.AddTruck("DT-ON", createdAt: DateTime.Now.AddYears(-1));
            _db.AddMaintenanceType("تغيير زيت", intervalDays: 30);

            var item = Assert.Single(await Evaluate());
            Assert.Equal(active.Id, item.DumpTruckId);
        }

        [Fact]
        public async Task Interval_values_must_be_positive()
        {
            var handler = new CreateMaintenanceTypeCommandHandler(_db.Context, _db.Mapper, NullLogger<CreateMaintenanceTypeCommandHandler>.Instance);

            await Assert.ThrowsAsync<BusinessRuleException>(() => handler.Handle(
                new CreateMaintenanceTypeCommand(_db.UserId, new CreateMaintenanceTypeDto { Name = "x", IsActive = true, IntervalDays = 0 }), CancellationToken.None));
            await Assert.ThrowsAsync<BusinessRuleException>(() => handler.Handle(
                new CreateMaintenanceTypeCommand(_db.UserId, new CreateMaintenanceTypeDto { Name = "y", IsActive = true, IntervalTrips = -5 }), CancellationToken.None));

            var ok = await handler.Handle(
                new CreateMaintenanceTypeCommand(_db.UserId, new CreateMaintenanceTypeDto { Name = "زيت", IsActive = true, IntervalDays = 30, IntervalTrips = 300 }), CancellationToken.None);
            Assert.Equal(30, ok.Data!.IntervalDays);
            Assert.Equal(300, ok.Data.IntervalTrips);
        }
    }
}
