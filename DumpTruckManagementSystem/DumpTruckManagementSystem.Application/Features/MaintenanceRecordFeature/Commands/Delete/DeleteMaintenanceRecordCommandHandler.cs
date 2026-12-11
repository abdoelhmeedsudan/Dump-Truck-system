using DumpTruckManagementSystem.Application.Rules;
using DumpTruckManagementSystem.Domain.Enums;
using DumpTruckManagementSystem.Shared.Exceptions;
using DumpTruckManagementSystem.Persistence.Contexts;
using DumpTruckManagementSystem.Shared.Wrappers;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using System.Net;

namespace DumpTruckManagementSystem.Application.Features.MaintenanceRecordFeature.Commands.Delete
{
    public class DeleteMaintenanceRecordCommandHandler : IRequestHandler<DeleteMaintenanceRecordCommand, Response<bool>>
    {
        private readonly AppDbContext _context;
        private readonly ILogger<DeleteMaintenanceRecordCommandHandler> _logger;

        public DeleteMaintenanceRecordCommandHandler(AppDbContext context, ILogger<DeleteMaintenanceRecordCommandHandler> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<Response<bool>> Handle(DeleteMaintenanceRecordCommand request, CancellationToken cancellationToken)
        {
            try
            {
                var entity = await _context.MaintenanceRecords
                    .FirstOrDefaultAsync(x => x.Id == request.id && !x.IsDeleted, cancellationToken);

                if (entity == null)
                    throw new NotFoundException("السجل المطلوب غير موجود أو تم حذفه");

                entity.IsDeleted = true;
                entity.EditAt = DateTime.Now;
                entity.EditBy = request.userId.ToString();

                _context.MaintenanceRecords.Update(entity);

                // حذف صيانة مفتوحة أوقفت القلاب → يعود القلاب نشطاً إن لم تبقَ صيانة متوقفة أخرى
                if (entity.Status == MaintenanceStatus.Open && entity.TruckStopped)
                    await MaintenanceWorkflow.ReleaseTruckIfNoOpenAsync(_context, entity.DumpTruckId, entity.Id, entity.EditBy!, cancellationToken);
                var deleted = await _context.SaveChangesAsync(cancellationToken);

                if (deleted > 0)
                    return new Response<bool>
                    {
                        Data = true,
                        Succeeded = true,
                        Message = "Deleted Successfully",
                        HttpStatusCode = HttpStatusCode.OK
                    };

                throw new Exception("Error while deleting MaintenanceRecord");
            }
            catch (Exception ex)
            {
                _logger.LogError($"Error when trying to delete MaintenanceRecord: {ex.Message} {ex.InnerException?.Message}");
                throw;
            }
        }
    }
}
