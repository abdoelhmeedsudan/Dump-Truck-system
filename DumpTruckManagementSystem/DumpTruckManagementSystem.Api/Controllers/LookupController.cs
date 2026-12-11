using DumpTruckManagementSystem.Application.Features.LookupFeature;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace DumpTruckManagementSystem.Api.Controllers
{
    /// <summary>
    /// قوائم منسدلة خفيفة بدون صفحات.
    /// GET api/Lookup/{type}
    /// type: sites | drivers | dump-trucks | expense-types | maintenance-types | shifts | shift-truck-entries
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class LookupController : BaseApiController<LookupController>
    {
        [HttpGet("{type}")]
        public async Task<IActionResult> GetAsync(string type)
        {
            return await APIExecute(new GetLookupQuery(type));
        }
    }
}
