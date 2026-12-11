using DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos;
using DumpTruckManagementSystem.Application.Dtos.ShiftTruckEntryDtos;
using DumpTruckManagementSystem.Application.Features.DashboardFeature.Queries.Handler;
using DumpTruckManagementSystem.Application.Features.DashboardFeature.Queries.Query;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Complete;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Create;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Delete;
using DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Update;
using DumpTruckManagementSystem.Application.Features.ShiftTruckEntryFeature.Commands.Create;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Tests.Infrastructure;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace DumpTruckManagementSystem.Tests.Integration
{
    /// <summary>
    /// المرحلة الأولى: ربط الصيانة بحالة القلاب (عبر المعالجات الحقيقية).
    /// </summary>
    public class MaintenanceStatusWorkflowTests : IDisposable
    {
        private readonly TestDb _db = new();
        private readonly DumpTruck _truck;
        private readonly MaintenanceType _type;
        private static DateOnly Today => TestDb.Today;

        public MaintenanceStatusWorkflowTests()
        {
            _truck = _db.AddTruck();
            _type = _db.AddMaintenanceType();
        }

        public void Dispose() => _db.Dispose();

        // ------------------------------------------------------------------ helpers

        private async Task<MaintenanceRecordDto> Create(bool truckStopped, DateOnly? start = null, MaintenanceStatus? status = null,
            DateOnly? end = null, Guid? truckId = null)
        {
            var handler = new CreateMaintenanceRecordCommandHandler(_db.Context, _db.Mapper, NullLogger<CreateMaintenanceRecordCommandHandler>.Instance);
            var result = await handler.Handle(new CreateMaintenanceRecordCommand(_db.UserId, new CreateMaintenanceRecordDto
            {
                MaintenanceDate = start ?? Today.AddDays(-2),
                DumpTruckId = truckId ?? _truck.Id,
                MaintenanceTypeId = _type.Id,
                PartsCost = 100,
                LaborCost = 50,
                TotalCost = 150,
                TruckStopped = truckStopped,
                Status = status,
                EndDate = end
            }), CancellationToken.None);
            return result.Data!;
        }

        private Task<Shared.Wrappers.Response<MaintenanceRecordDto>> Complete(Guid id, DateOnly end, decimal? parts = null)
        {
            var handler = new CompleteMaintenanceRecordCommandHandler(_db.Context, _db.Mapper);
            return handler.Handle(new CompleteMaintenanceRecordCommand(_db.UserId, id,
                new CompleteMaintenanceRecordDto { EndDate = end, PartsCost = parts }), CancellationToken.None);
        }

        private DumpTruckStatus TruckStatus(Guid? id = null)
            => _db.Fresh().DumpTrucks.Single(x => x.Id == (id ?? _truck.Id)).Status;

        // ------------------------------------------------------------------ tests

        [Fact]
        public async Task Opening_maintenance_with_truck_stopped_puts_truck_under_maintenance()
        {
            var dto = await Create(truckStopped: true);

            Assert.Equal(MaintenanceStatus.Open, dto.Status);
            Assert.Null(dto.EndDate);
            Assert.Equal(3, dto.DowntimeDays); // started 2 days ago, inclusive of today
            Assert.Equal(DumpTruckStatus.UnderMaintenance, TruckStatus());
        }

        [Fact]
        public async Task Maintenance_without_stop_is_completed_and_truck_stays_active()
        {
            var dto = await Create(truckStopped: false);

            Assert.Equal(MaintenanceStatus.Completed, dto.Status);
            Assert.Equal(dto.MaintenanceDate, dto.EndDate);
            Assert.Equal(0, dto.DowntimeDays);
            Assert.Equal(DumpTruckStatus.Active, TruckStatus());
        }

        [Fact]
        public async Task Completing_maintenance_returns_truck_to_active_and_records_downtime()
        {
            var open = await Create(truckStopped: true, start: Today.AddDays(-4));

            var result = await Complete(open.Id, Today.AddDays(-1), parts: 300);

            Assert.Equal(MaintenanceStatus.Completed, result.Data!.Status);
            Assert.Equal(Today.AddDays(-1), result.Data.EndDate);
            Assert.Equal(4, result.Data.DowntimeDays);
            Assert.Equal(300, result.Data.PartsCost);
            Assert.Equal(DumpTruckStatus.Active, TruckStatus());
        }

        [Fact]
        public async Task Completing_twice_is_rejected()
        {
            var open = await Create(truckStopped: true);
            await Complete(open.Id, Today);

            var ex = await Assert.ThrowsAsync<BusinessRuleException>(() => Complete(open.Id, Today));
            Assert.Contains("مكتملة مسبقاً", ex.Message);
        }

        [Fact]
        public async Task Completing_an_already_completed_record_is_rejected()
        {
            var completed = await Create(truckStopped: false);
            await Assert.ThrowsAsync<BusinessRuleException>(() => Complete(completed.Id, Today));
        }

        [Fact]
        public async Task Completing_with_end_before_start_is_rejected()
        {
            var open = await Create(truckStopped: true, start: Today.AddDays(-2));
            await Assert.ThrowsAsync<BusinessRuleException>(() => Complete(open.Id, Today.AddDays(-3)));
            Assert.Equal(DumpTruckStatus.UnderMaintenance, TruckStatus());
        }

        [Fact]
        public async Task Completing_unknown_record_returns_not_found()
            => await Assert.ThrowsAsync<NotFoundException>(() => Complete(Guid.NewGuid(), Today));

        [Fact]
        public async Task Truck_stays_under_maintenance_until_all_stopping_maintenances_are_completed()
        {
            var first = await Create(truckStopped: true);
            var second = await Create(truckStopped: true);

            await Complete(first.Id, Today);
            Assert.Equal(DumpTruckStatus.UnderMaintenance, TruckStatus());

            await Complete(second.Id, Today);
            Assert.Equal(DumpTruckStatus.Active, TruckStatus());
        }

        [Fact]
        public async Task Inactive_truck_status_is_never_changed_automatically()
        {
            var inactive = _db.AddTruck("DT-009", DumpTruckStatus.Inactive);

            var open = await Create(truckStopped: true, truckId: inactive.Id);
            Assert.Equal(DumpTruckStatus.Inactive, TruckStatus(inactive.Id));

            await Complete(open.Id, Today);
            Assert.Equal(DumpTruckStatus.Inactive, TruckStatus(inactive.Id));
        }

        [Fact]
        public async Task Deleting_open_stopping_maintenance_returns_truck_to_active()
        {
            var open = await Create(truckStopped: true);
            var handler = new DeleteMaintenanceRecordCommandHandler(_db.Context, NullLogger<DeleteMaintenanceRecordCommandHandler>.Instance);

            await handler.Handle(new DeleteMaintenanceRecordCommand(_db.UserId, open.Id), CancellationToken.None);

            Assert.Equal(DumpTruckStatus.Active, TruckStatus());
        }

        [Fact]
        public async Task Update_cannot_set_end_date_on_open_maintenance_or_move_it_to_another_truck()
        {
            var open = await Create(truckStopped: true);
            var other = _db.AddTruck("DT-002");
            var handler = new UpdateMaintenanceRecordCommandHandler(_db.Context, _db.Mapper, NullLogger<UpdateMaintenanceRecordCommandHandler>.Instance);

            UpdateMaintenanceRecordDto Body(Guid truckId, DateOnly? end) => new()
            {
                Id = open.Id,
                MaintenanceDate = open.MaintenanceDate,
                DumpTruckId = truckId,
                MaintenanceTypeId = _type.Id,
                PartsCost = 1,
                LaborCost = 1,
                TotalCost = 2,
                EndDate = end
            };

            await Assert.ThrowsAsync<BusinessRuleException>(() =>
                handler.Handle(new UpdateMaintenanceRecordCommand(_db.UserId, Body(_truck.Id, Today)), CancellationToken.None));
            await Assert.ThrowsAsync<BusinessRuleException>(() =>
                handler.Handle(new UpdateMaintenanceRecordCommand(_db.UserId, Body(other.Id, null)), CancellationToken.None));

            // A normal edit (costs) still works and keeps the record open
            var ok = await handler.Handle(new UpdateMaintenanceRecordCommand(_db.UserId, Body(_truck.Id, null)), CancellationToken.None);
            Assert.Equal(MaintenanceStatus.Open, ok.Data!.Status);
        }

        [Fact]
        public async Task Update_of_completed_maintenance_validates_end_date()
        {
            var done = await Create(truckStopped: true, status: MaintenanceStatus.Completed, start: Today.AddDays(-5), end: Today.AddDays(-3));
            var handler = new UpdateMaintenanceRecordCommandHandler(_db.Context, _db.Mapper, NullLogger<UpdateMaintenanceRecordCommandHandler>.Instance);

            var body = new UpdateMaintenanceRecordDto
            {
                Id = done.Id,
                MaintenanceDate = Today.AddDays(-2), // start after the existing end date
                DumpTruckId = _truck.Id,
                MaintenanceTypeId = _type.Id
            };

            await Assert.ThrowsAsync<BusinessRuleException>(() =>
                handler.Handle(new UpdateMaintenanceRecordCommand(_db.UserId, body), CancellationToken.None));
        }

        [Fact]
        public async Task Recording_a_past_completed_stop_does_not_change_truck_status()
        {
            var dto = await Create(truckStopped: true, status: MaintenanceStatus.Completed, start: Today.AddDays(-10), end: Today.AddDays(-8));

            Assert.Equal(3, dto.DowntimeDays);
            Assert.Equal(DumpTruckStatus.Active, TruckStatus());
        }

        [Fact]
        public async Task Truck_under_open_maintenance_cannot_be_added_to_a_shift()
        {
            await Create(truckStopped: true);
            var site = _db.AddSite();
            var shift = new Shift { SiteId = site.Id, ShiftDate = Today, Notes = "", CreatedBy = "seed" };
            _db.Context.Shifts.Add(shift);
            _db.Context.SaveChanges();

            var handler = new CreateShiftTruckEntryCommandHandler(_db.Context, _db.Mapper, NullLogger<CreateShiftTruckEntryCommandHandler>.Instance);
            var ex = await Assert.ThrowsAsync<BusinessRuleException>(() => handler.Handle(
                new CreateShiftTruckEntryCommand(_db.UserId, new CreateShiftTruckEntryDto { ShiftId = shift.Id, DumpTruckId = _truck.Id, TripsCount = 3 }),
                CancellationToken.None));
            Assert.Contains("تحت الصيانة", ex.Message);
        }

        [Fact]
        public async Task Dashboard_long_maintenance_alert_uses_open_maintenance_start_date()
        {
            await Create(truckStopped: true, start: Today.AddDays(-10));

            var dashboard = await new GetDashboardQueryHandler(_db.Context).Handle(new GetDashboardQuery(), CancellationToken.None);

            var alert = Assert.Single(dashboard.Data!.Alerts, a => a.Type == "maintenance");
            Assert.Contains("منذ 10 يوم", alert.Message);
            Assert.Contains(Today.AddDays(-10).ToString("yyyy-MM-dd"), alert.Message);
        }
    }
}
