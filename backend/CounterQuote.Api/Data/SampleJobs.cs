using CounterQuote.Api.Models;

namespace CounterQuote.Api.Data;

/// <summary>
/// Two sample jobs with real drawings, so the app shows something useful on
/// first run. The JSON matches the web app's Design type (frontend/src/design/types.ts),
/// and the totals match what its pricing calculates for these designs.
/// </summary>
public static class SampleJobs
{
    public static Job[] Create()
    {
        DateTime now = DateTime.UtcNow;
        return
        [
            new Job
            {
                CustomerName = "Sample: Kitchen",
                Material = "Quartz · Group 2",
                CreatedDate = now,
                UpdatedDate = now,
                AreaSqFt = 31.61m,
                QuoteTotal = 3595m,
                DesignJson = """
                {"version":1,"materialId":"quartz-2","thickness":"3cm","edgeProfileId":"half-bullnose","options":{"tearOut":false},
                 "pieces":[{"id":"kitchen","name":"Kitchen","rotation":0,
                   "legs":[{"id":"a","length":120,"depth":25.5,"turn":90},{"id":"b","length":84,"depth":25.5,"turn":0}],
                   "edges":{"end.end":"finished"},"backsplash":{"leg0.back":"4in","leg1.back":"4in","start.end":"4in"},"corners":{"front2":"radius"},
                   "cutouts":[{"id":"sink","type":"undermount-sink","legIndex":0,"offset":47,"width":30,"depth":18,"faucetHoles":2}]}]}
                """,
            },
            new Job
            {
                CustomerName = "Sample: Bathroom",
                Material = "Marble",
                CreatedDate = now,
                UpdatedDate = now,
                AreaSqFt = 9.17m,
                QuoteTotal = 1405m,
                DesignJson = """
                {"version":1,"materialId":"marble","thickness":"3cm","edgeProfileId":"eased","options":{"tearOut":false},
                 "pieces":[{"id":"vanity","name":"Vanity","rotation":0,
                   "legs":[{"id":"a","length":60,"depth":22,"turn":0}],
                   "edges":{"end.end":"finished"},"backsplash":{"leg0.back":"4in","start.end":"4in"},"corners":{"front1":"radius"},
                   "cutouts":[{"id":"sink","type":"vanity-sink","legIndex":0,"offset":30,"width":19,"depth":15,"faucetHoles":3}]}]}
                """,
            },
        ];
    }
}
