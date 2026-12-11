using DumpTruckManagementSystem.Application.Dtos.LookupDtos;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.LookupFeature
{
    /// <summary>
    /// قوائم منسدلة بدون صفحات (كل العناصر غير المحذوفة).
    /// العناصر غير النشطة تُرجع مع IsActive = false لتظهر في التعديل وتُعطّل في الإضافة.
    /// Type: sites | drivers | dump-trucks | expense-types | maintenance-types | shifts | shift-truck-entries
    /// </summary>
    public record GetLookupQuery(string Type) : IRequest<Response<List<LookupItemDto>>>;

    public class GetLookupQueryHandler : IRequestHandler<GetLookupQuery, Response<List<LookupItemDto>>>
    {
        private readonly AppDbContext _context;

        public GetLookupQueryHandler(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Response<List<LookupItemDto>>> Handle(GetLookupQuery request, CancellationToken ct)
        {
            List<LookupItemDto> items = (request.Type ?? string.Empty).ToLowerInvariant() switch
            {
                "sites" => await _context.Sites.AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderBy(x => x.Name)
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = x.Code == null || x.Code == "" ? x.Name : x.Name + " (" + x.Code + ")"
                    })
                    .ToListAsync(ct),

                "drivers" => await _context.Drivers.AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderBy(x => x.FullName)
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = x.FullName,
                        IsActive = x.IsActive,
                        Info = x.IsActive ? null : "غير نشط"
                    })
                    .ToListAsync(ct),

                "dump-trucks" => await _context.DumpTrucks.AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderBy(x => x.TruckNumber)
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = x.TruckNumber + " - " + x.PlateNumber,
                        IsActive = x.Status == DumpTruckStatus.Active,
                        Info = x.Status == DumpTruckStatus.UnderMaintenance ? "تحت الصيانة"
                             : x.Status == DumpTruckStatus.Inactive ? "غير نشط" : null
                    })
                    .ToListAsync(ct),

                "expense-types" => await _context.ExpenseTypes.AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderBy(x => x.Name)
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = x.Name,
                        IsActive = x.IsActive,
                        Info = x.IsActive ? null : "غير نشط"
                    })
                    .ToListAsync(ct),

                "maintenance-types" => await _context.MaintenanceTypes.AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderBy(x => x.Name)
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = x.Name,
                        IsActive = x.IsActive,
                        Info = x.IsActive ? null : "غير نشط"
                    })
                    .ToListAsync(ct),

                "shifts" => (await _context.Shifts.AsNoTracking()
                    .Where(x => !x.IsDeleted)
                    .OrderByDescending(x => x.ShiftDate)
                    .Select(x => new { x.Id, x.ShiftDate, x.SiteId, SiteName = x.Site.Name })
                    .ToListAsync(ct))
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = $"{x.ShiftDate:yyyy-MM-dd} - {x.SiteName}",
                        ParentId = x.SiteId
                    })
                    .ToList(),

                "shift-truck-entries" => (await _context.ShiftTruckEntries.AsNoTracking()
                    .Where(x => !x.IsDeleted && !x.Shift.IsDeleted)
                    .OrderByDescending(x => x.Shift.ShiftDate)
                    .ThenBy(x => x.DumpTruck.TruckNumber)
                    .Select(x => new
                    {
                        x.Id,
                        x.ShiftId,
                        x.Shift.ShiftDate,
                        SiteName = x.Shift.Site.Name,
                        x.DumpTruck.TruckNumber,
                        DriverName = x.Driver != null ? x.Driver.FullName : null
                    })
                    .ToListAsync(ct))
                    .Select(x => new LookupItemDto
                    {
                        Id = x.Id,
                        Name = $"{x.ShiftDate:yyyy-MM-dd} - {x.SiteName} - {x.TruckNumber}"
                               + (x.DriverName != null ? $" - {x.DriverName}" : ""),
                        ParentId = x.ShiftId
                    })
                    .ToList(),

                _ => throw new BusinessRuleException($"نوع القائمة غير معروف: {request.Type}")
            };

            return new Response<List<LookupItemDto>>
            {
                Data = items,
                Succeeded = true,
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
