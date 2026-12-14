using CounterQuote.Api.Models;
using CounterQuote.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace CounterQuote.Api.Controllers;

[ApiController]
[Route("api/quote")]
public class QuoteController(GeometryService geometryService, PricingService pricingService) : ControllerBase
{
    [HttpGet("catalog")]
    public ActionResult<PricingCatalogDto> GetCatalog()
    {
        return Ok(pricingService.GetPricingCatalog());
    }

    [HttpPost("calculate")]
    public ActionResult<QuoteResultDto> Calculate([FromBody] CountertopConfiguration config)
    {
        var geometry = geometryService.CalculateGeometry(config);
        var quote = pricingService.CalculateQuote(config, geometry);
        return Ok(quote);
    }
}
