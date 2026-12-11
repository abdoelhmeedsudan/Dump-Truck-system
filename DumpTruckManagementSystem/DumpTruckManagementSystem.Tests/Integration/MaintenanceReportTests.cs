using DumpTruckManagementSystem.Application.Dtos.ReportDtos;
using DumpTruckManagementSystem.Application.Features.ReportFeature;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Tests.Infrastructure;
using Xunit;

namespace DumpTruckManagementSystem.Tests.Integration
{
    /// <summary>
    /// المرحلة الثالثة: تقرير الصيانة + التأكد من عدم تأثر تقرير القلابات الحالي.
    /// </summary>
    public class MaintenanceReportTests : IDisposable
    {
        private readonly TestDb _db = new();
        private readonly DumpTruck _t1;
        private readonly DumpTruck _t2;
        private readonly MaintenanceType _oil;
        private readonly MaintenanceType _brakes;
        private readonly Site _site;

        // Fixed month in the past so "today" never clips the data
        private static readonly DateOnly From = new(2026, 3, 1);
        private static readonly DateOnly To = new(2026, 3, 31);
        private static DateOnly Day(int d) => new(2026, 3, d);

        public MaintenanceReportTests()
        {
            _t1 = _db.AddTruck("DT-001");
            _t2 = _db.AddTruck("DT-002");
            _oil = _db.AddMaintenanceType("تغيير زيت");
            _brakes = _db.AddMaintenanceType("فرامل");
            _site = _db.AddSite();

            // DT-001: two maintenances in March (one stop of 3 days), 100 trips
            _db.AddMaintenance(_t1.Id, _oil.Id, Day(5), Day(5), parts: 200, labor: 100, doneBy: "ورشة النور");
            _db.AddMaintenance(_t1.Id, _brakes.Id, Day(10), Day(12), truckStopped: true, parts: 500, labor: 200, doneBy: " ورشة النور ");
            _db.AddTrips(_t1.Id, _site.Id, Day(2), 60);
            _db.AddTrips(_t1.Id, _site.Id, Day(20), 40);

            // DT-002: maintenance without workshop, no trips; stop that started in February and ended March 2
            _db.AddMaintenance(_t2.Id, _oil.Id, Day(15), Day(15), parts: 50, labor: 50);
            _db.AddMaintenance(_t2.Id, _brakes.Id, new DateOnly(2026, 2, 25), Day(2), truckStopped: true, parts: 999, labor: 0);

            // Outside the period
            _db.AddMaintenance(_t1.Id, _oil.Id, new DateOnly(2026, 4, 2), new DateOnly(2026, 4, 2), parts: 1000);
        }

        public void Dispose() => _db.Dispose();

        private async Task<MaintenanceReportDto> Run(Guid? truckId = null, Guid? typeId = null)
            => (await new GetMaintenanceReportQueryHandler(_db.Context)
                .Handle(new GetMaintenanceReportQuery(From, To, truckId, typeId), CancellationToken.None)).Data!;

        [Fact]
        public async Task Costs_per_truck_include_only_maintenance_started_in_the_period()
        {
            var report = await Run();

            var t1 = report.ByTruck.Single(x => x.Id == _t1.Id);
            Assert.Equal(2, t1.Count);
            Assert.Equal(700, t1.PartsCost);
            Assert.Equal(300, t1.LaborCost);
            Assert.Equal(1000, t1.TotalCost);

            var t2 = report.ByTruck.Single(x => x.Id == _t2.Id);
            Assert.Equal(1, t2.Count);          // the February one is excluded from costs
            Assert.Equal(100, t2.TotalCost);
        }

        [Fact]
        public async Task Cost_per_trip_uses_actual_trips_and_is_null_without_trips()
        {
            var report = await Run();

            var t1 = report.ByTruck.Single(x => x.Id == _t1.Id);
            Assert.Equal(100, t1.Trips);
            Assert.Equal(10m, t1.CostPerTrip);  // 1000 / 100

            Assert.Null(report.ByTruck.Single(x => x.Id == _t2.Id).CostPerTrip);
        }

        [Fact]
        public async Task Downtime_counts_only_the_part_inside_the_period()
        {
            var report = await Run();

            Assert.Equal(3, report.ByTruck.Single(x => x.Id == _t1.Id).DowntimeDays); // March 10..12
            Assert.Equal(2, report.ByTruck.Single(x => x.Id == _t2.Id).DowntimeDays); // Feb 25..Mar 2 → Mar 1..2
        }

        [Fact]
        public async Task Overlapping_stops_are_not_double_counted()
        {
            _db.AddMaintenance(_t1.Id, _oil.Id, Day(11), Day(14), truckStopped: true);

            var report = await Run();
            Assert.Equal(5, report.ByTruck.Single(x => x.Id == _t1.Id).DowntimeDays); // 10..14
        }

        [Fact]
        public async Task Groups_by_type_and_by_workshop()
        {
            var report = await Run();

            var oil = report.ByType.Single(x => x.Id == _oil.Id);
            Assert.Equal(2, oil.Count);
            Assert.Equal(400, oil.TotalCost);
            Assert.Equal(200, oil.AverageCost);

            // " ورشة النور " and "ورشة النور" are the same workshop
            var nour = report.ByWorkshop.Single(x => x.Name == "ورشة النور");
            Assert.Equal(2, nour.Count);
            Assert.Equal(1000, nour.TotalCost);

            var unknown = report.ByWorkshop.Single(x => x.Name == GetMaintenanceReportQueryHandler.UnknownWorkshop);
            Assert.Equal(100, unknown.TotalCost);
        }

        [Fact]
        public async Task Filters_by_truck_and_type()
        {
            var byTruck = await Run(truckId: _t2.Id);
            Assert.Single(byTruck.ByTruck);
            Assert.Equal(100, byTruck.ByType.Sum(x => x.TotalCost));

            var byType = await Run(typeId: _brakes.Id);
            Assert.Equal(700, byType.ByTruck.Single(x => x.Id == _t1.Id).TotalCost);
            Assert.Equal(0, byType.ByTruck.Single(x => x.Id == _t2.Id).TotalCost);
            Assert.Single(byType.ByType);
        }

        [Fact]
        public async Task Open_stop_counts_until_today_and_is_reported_as_open()
        {
            var today = TestDb.Today;
            _db.AddMaintenance(_t2.Id, _oil.Id, today.AddDays(-3), null, MaintenanceStatus.Open, truckStopped: true);

            var report = (await new GetMaintenanceReportQueryHandler(_db.Context)
                .Handle(new GetMaintenanceReportQuery(today.AddDays(-10), today, _t2.Id, null), CancellationToken.None)).Data!;

            var t2 = Assert.Single(report.ByTruck);
            Assert.Equal(4, t2.DowntimeDays);
            Assert.Equal(1, t2.OpenCount);
        }

        [Fact]
        public async Task Invalid_range_is_rejected()
            => await Assert.ThrowsAsync<BusinessRuleException>(() => new GetMaintenanceReportQueryHandler(_db.Context)
                .Handle(new GetMaintenanceReportQuery(To, From, null, null), CancellationToken.None));

        [Fact]
        public async Task Existing_truck_report_still_reports_the_same_maintenance_cost()
        {
            var result = await new GetReportQueryHandler(_db.Context)
                .Handle(new GetReportQuery("trucks", From, To), CancellationToken.None);

            var t1 = result.Data!.Single(x => x.Id == _t1.Id);
            Assert.Equal(1000, t1.MaintenanceCost);
            Assert.Equal(100, t1.Trips);
            Assert.Equal(10000, t1.Revenue); // 100 trips × 100
        }
    }
}
