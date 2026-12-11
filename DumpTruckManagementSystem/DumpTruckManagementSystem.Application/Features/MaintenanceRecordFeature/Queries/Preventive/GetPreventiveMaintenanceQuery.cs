using DumpTruckManagementSystem.Application.Dtos.MaintenanceRecordDtos;
using DumpTruckManagementSystem.Application.Rules;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Queries.Preventive
{
    /// <summary>
    /// جدول الصيانة الدورية. OnlyAlerts = true: المستحقة والقريبة والمتأخرة فقط.
    /// </summary>
    public record GetPreventiveMaintenanceQuery(bool OnlyAlerts) : IRequest<Response<List<PreventiveMaintenanceItemDto>>>;

    public class GetPreventiveMaintenanceQueryHandler : IRequestHandler<GetPreventiveMaintenanceQuery, Response<List<PreventiveMaintenanceItemDto>>>
    {
        private readonly AppDbContext _context;

        public GetPreventiveMaintenanceQueryHandler(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Response<List<PreventiveMaintenanceItemDto>>> Handle(GetPreventiveMaintenanceQuery request, CancellationToken ct)
        {
            var items = await PreventiveMaintenanceService.EvaluateAsync(_context, MaintenanceWorkflow.Today(), ct);
            if (request.OnlyAlerts)
                items = items.Where(x => x.Status != nameof(PreventiveStatus.Ok)).ToList();

            return new Response<List<PreventiveMaintenanceItemDto>>
            {
                Data = items,
                Succeeded = true,
                HttpStatusCode = HttpStatusCode.OK
            };
        }
    }
}
