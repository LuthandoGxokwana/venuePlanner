# Venue Planner

Venue Planner is a web app for sketching a venue floor plan and arranging chairs and tables on it. Layouts are saved to a SQL Server database and can be reopened and edited later.

## Features

- Draw a venue outline with freehand strokes or by placing points.
- Generate batches of chairs or tables with adjustable quantity, size, colour, and shape.
- Move, rotate, reorder, and delete furniture on the canvas.
- Save, update, load, and delete named layouts.

## Technology

- **Frontend:** Angular 21, TypeScript, HTML canvas
- **Backend:** ASP.NET Core Web API on .NET 10
- **Persistence:** Entity Framework Core and SQL Server

## Prerequisites

- .NET 10 SDK
- Node.js and npm versions supported by Angular 21
- SQL Server LocalDB (the default connection) or another SQL Server instance

## Database setup

The API expects a database named `VenuePlanner` with the layout tables. The current schema script is [`database/venuePlannerLatest.sql`](database/venuePlannerLatest.sql).

1. Review the script's database file locations and adjust them for your machine if needed.
2. Run the script against your SQL Server instance (for example, in SQL Server Management Studio).
3. Check the connection string in [`backend/VenuePlanner/appsettings.json`](backend/VenuePlanner/appsettings.json). The default targets `(localdb)\mssqllocaldb` with Windows integrated authentication. For another server, update `ConnectionStrings:VenuePlanner`.

You can override configuration with .NET environment variables, for example `ConnectionStrings__VenuePlanner`.

## Run locally

Start the API in one terminal:

```powershell
cd .\backend\VenuePlanner
dotnet restore
dotnet run --launch-profile http
```

The API listens at `http://localhost:5263`. Its health endpoint is `http://localhost:5263/health`; in Development, the OpenAPI document is available at `http://localhost:5263/openapi/v1.json`.

Start the Angular app in a second terminal:

```powershell
cd .\frontend
npm install
npm start
```

Angular's development server is normally available at `http://localhost:4200`. The development frontend calls the API at `http://localhost:5263/api`, as configured in [`frontend/src/environments/environment.ts`](frontend/src/environments/environment.ts).

If the browser blocks API requests because of CORS, set `Cors:AllowedOrigins` in the backend configuration to the exact frontend origin, such as `http://localhost:4200`. The API uses an origin allow-list.

## API

All layout endpoints are under `/api/layouts`:

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/layouts` | List saved layouts, newest updated first |
| `GET` | `/api/layouts/{id}` | Get a layout and its points and furniture |
| `POST` | `/api/layouts` | Create a layout |
| `PUT` | `/api/layouts/{id}` | Replace a layout's details, points, and furniture |
| `DELETE` | `/api/layouts/{id}` | Delete a layout |

The API expects JSON properties in camelCase. A minimal create request looks like:

```json
{
  "name": "Reception",
  "canvasWidth": 1200,
  "canvasHeight": 680,
  "venuePoints": [
    { "x": 100, "y": 100 },
    { "x": 500, "y": 100 },
    { "x": 500, "y": 400 }
  ],
  "items": [
    {
      "id": "chair-1",
      "type": "chair",
      "x": 200,
      "y": 200,
      "width": 24,
      "height": 24,
      "rotation": 0,
      "color": "#b45309",
      "shape": "circle"
    }
  ]
}
```

Item `type` must be `chair` or `table`; `shape` must be `circle` or `square`. Coordinates, dimensions, and rotation are measured in canvas units.

## Production configuration

The production frontend uses `/api` as its API base URL. Serve the API behind the same origin at that path, or change [`frontend/src/environments/environment.prod.ts`](frontend/src/environments/environment.prod.ts) to the deployed API URL. Configure the backend connection string and allowed CORS origins for the deployment environment.
