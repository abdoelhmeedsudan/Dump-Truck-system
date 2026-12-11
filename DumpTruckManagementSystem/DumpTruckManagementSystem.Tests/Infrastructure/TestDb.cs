using AutoMapper;
using DumpTruckManagementSystem.Application.AutoMapper;
using DumpTruckManagementSystem.Domain.Entities;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace DumpTruckManagementSystem.Tests.Infrastructure
{
    /// <summary>
    /// قاعدة بيانات InMemory مستقلة لكل اختبار + AutoMapper الحقيقي للمشروع + بيانات أساسية.
    /// اختبارات التكامل هنا تشغّل المعالجات الحقيقية (MediatR handlers) مع AppDbContext الحقيقي
    /// (نفس الإعدادات وفلتر الحذف الناعم)، لكن على مزود InMemory بدلاً من SQL Server.
    /// </summary>
    public sealed class TestDb : IDisposable
    {
        public AppDbContext Context { get; }
        public IMapper Mapper { get; }
        public Guid UserId { get; } = Guid.NewGuid();

        public static DateOnly Today => DateOnly.FromDateTime(DateTime.Now);

        public TestDb()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase($"tests-{Guid.NewGuid()}")
                .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
                .Options;

            Context = new AppDbContext(options);
            Context.Database.EnsureCreated();

            Mapper = new MapperConfiguration(cfg => cfg.AddProfile<AutoMapperProfile>()).CreateMapper();
        }

        /// <summary>سياق جديد على نفس قاعدة البيانات (لقراءة ما حُفظ فعلاً دون كاش التتبع).</summary>
        public AppDbContext Fresh()
        {
            Context.ChangeTracker.Clear();
            return Context;
        }

        // ------------------------------------------------------------------ seed helpers

        public DumpTruck AddTruck(string number = "DT-001", DumpTruckStatus status = DumpTruckStatus.Active, DateTime? createdAt = null)
        {
            var truck = new DumpTruck
            {
                TruckNumber = number,
                PlateNumber = "P-" + number,
                TruckType = "Large",
                LoadCapacity = 20,
                Status = status,
                CreatedBy = "seed",
                CreatedAt = createdAt ?? DateTime.Now.AddYears(-1)
            };
            Context.DumpTrucks.Add(truck);
            Context.SaveChanges();
            return truck;
        }

        public MaintenanceType AddMaintenanceType(string name = "تغيير زيت", int? intervalDays = null, int? intervalTrips = null, bool isActive = true)
        {
            var type = new MaintenanceType
            {
                Name = name,
                IsActive = isActive,
                IntervalDays = intervalDays,
                IntervalTrips = intervalTrips,
                CreatedBy = "seed"
            };
            Context.MaintenanceTypes.Add(type);
            Context.SaveChanges();
            return type;
        }

        public Site AddSite(string name = "منجم 1")
        {
            // Code و Notes إجباريان في إعدادات قاعدة البيانات الحالية (SiteConfiguration)
            var site = new Site { Name = name, Code = name.Length > 10 ? name[..10] : name, Notes = "", CreatedBy = "seed" };
            Context.Sites.Add(site);
            Context.SaveChanges();
            return site;
        }

        public MaintenanceRecord AddMaintenance(Guid truckId, Guid typeId, DateOnly start, DateOnly? end,
            MaintenanceStatus status = MaintenanceStatus.Completed, bool truckStopped = false,
            decimal parts = 0, decimal labor = 0, string? doneBy = null)
        {
            var record = new MaintenanceRecord
            {
                DumpTruckId = truckId,
                MaintenanceTypeId = typeId,
                MaintenanceDate = start,
                EndDate = end,
                Status = status,
                TruckStopped = truckStopped,
                PartsCost = parts,
                LaborCost = labor,
                TotalCost = parts + labor,
                DoneBy = doneBy,
                CreatedBy = "seed"
            };
            Context.MaintenanceRecords.Add(record);
            Context.SaveChanges();
            return record;
        }

        /// <summary>يسجل نقلات لقلاب في يوم معين (ينشئ وردية للموقع إن لم توجد).</summary>
        public void AddTrips(Guid truckId, Guid siteId, DateOnly date, int trips, decimal? unitPrice = 100)
        {
            var shift = Context.Shifts.FirstOrDefault(x => x.SiteId == siteId && x.ShiftDate == date);
            if (shift == null)
            {
                shift = new Shift { SiteId = siteId, ShiftDate = date, Notes = "", CreatedBy = "seed" }; // Notes إجباري في ShiftConfiguration
                Context.Shifts.Add(shift);
                Context.SaveChanges();
            }

            Context.ShiftTruckEntries.Add(new ShiftTruckEntry
            {
                ShiftId = shift.Id,
                DumpTruckId = truckId,
                TripsCount = trips,
                TripUnitPrice = unitPrice,
                CreatedBy = "seed"
            });
            Context.SaveChanges();
        }

        public void Dispose() => Context.Dispose();
    }
}
