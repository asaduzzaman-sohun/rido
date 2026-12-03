export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Rido Ride Booking API",
    version: "1.0.0",
    description:
      "Express and TypeScript API for rider bookings, driver dispatch, live location updates, earnings, and admin oversight.",
  },
  servers: [{ url: "/api", description: "API Base Path" }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      ErrorResponse: {
        type: "object",
        properties: {
          code: { type: "string", example: "VALIDATION_ERROR" },
          message: { type: "string", example: "Invalid request" },
          requestId: { type: "string" },
        },
        required: ["code", "message"],
      },
      User: {
        type: "object",
        properties: {
          _id: { type: "string" },
          name: { type: "string" },
          email: { type: "string", format: "email" },
          role: { type: "string", enum: ["rider", "driver", "admin"] },
          status: {
            type: "string",
            enum: ["active", "pending", "blocked", "suspended"],
          },
          online: { type: "boolean" },
          phone: { type: "string" },
          vehicle: { type: "string" },
          emergencyContact: { type: "string" },
          location: {
            type: "object",
            properties: {
              lng: { type: "number" },
              lat: { type: "number" },
            },
          },
          ratingAvg: { type: "number", example: 4.8 },
          ratingCount: { type: "integer", example: 12 },
        },
      },
      AuthResponse: {
        type: "object",
        properties: {
          token: { type: "string" },
          user: { $ref: "#/components/schemas/User" },
        },
      },
      Ride: {
        type: "object",
        properties: {
          _id: { type: "string" },
          pickup: { type: "string" },
          destination: { type: "string" },
          pickupCoords: {
            type: "array",
            items: { type: "number" },
            minItems: 2,
            maxItems: 2,
          },
          destinationCoords: {
            type: "array",
            items: { type: "number" },
            minItems: 2,
            maxItems: 2,
          },
          paymentMethod: { type: "string", enum: ["cash", "wallet", "card"] },
          fare: { type: "number" },
          status: {
            type: "string",
            enum: [
              "requested",
              "accepted",
              "picked_up",
              "in_transit",
              "completed",
              "cancelled",
            ],
          },
          history: {
            type: "array",
            items: {
              type: "object",
              properties: {
                status: { type: "string" },
                at: { type: "string", format: "date-time" },
              },
            },
          },
          driverLocation: {
            type: "object",
            properties: {
              lng: { type: "number" },
              lat: { type: "number" },
            },
          },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["System"],
        summary: "Liveness probe",
        responses: {
          "200": { description: "Service is alive" },
        },
      },
    },
    "/ready": {
      get: {
        tags: ["System"],
        summary: "Readiness probe (verifies MongoDB connectivity)",
        responses: {
          "200": { description: "Service is ready" },
          "503": { description: "Database unavailable" },
        },
      },
    },
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a rider or driver account",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "email", "password", "role"],
                properties: {
                  name: { type: "string" },
                  email: { type: "string", format: "email" },
                  password: { type: "string", minLength: 8 },
                  role: { type: "string", enum: ["rider", "driver"] },
                  phone: { type: "string" },
                  vehicle: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Account created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthResponse" },
              },
            },
          },
          "400": { description: "Validation error" },
          "409": { description: "Email already registered" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with email and password",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Authenticated",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthResponse" },
              },
            },
          },
          "401": { description: "Invalid credentials" },
          "403": { description: "Account is blocked" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/auth/forgot-password": {
      post: {
        tags: ["Auth"],
        summary: "Request a 15-minute password reset code",
        responses: { "200": { description: "Reset code dispatched" } },
      },
    },
    "/auth/reset-password": {
      post: {
        tags: ["Auth"],
        summary: "Reset password with code and invalidate earlier tokens",
        responses: {
          "200": { description: "Password reset successful" },
          "400": { description: "Invalid or expired code" },
        },
      },
    },
    "/me/kyc": {
      patch: {
        tags: ["Account"],
        summary: "Submit or update driver KYC documents (vehicle, plate, license, NID)",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "KYC submitted for admin review" },
          "403": { description: "Blocked or non-driver" },
        },
      },
    },
    "/me": {
      get: {
        tags: ["Account"],
        summary: "Get current authenticated user",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "User profile",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/User" },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
      patch: {
        tags: ["Account"],
        summary: "Update current user profile",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Updated profile" },
          "400": { description: "Validation error" },
        },
      },
    },
    "/me/password": {
      patch: {
        tags: ["Account"],
        summary: "Change password and invalidate previous tokens",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Password changed and fresh token issued" },
          "400": { description: "Current password incorrect" },
        },
      },
    },
    "/me/availability": {
      patch: {
        tags: ["Account"],
        summary: "Toggle driver online availability",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Availability updated" },
          "403": { description: "Only active drivers may toggle availability" },
        },
      },
    },
    "/me/location": {
      patch: {
        tags: ["Account"],
        summary: "Update online driver GPS coordinates for geo-based matching",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Location updated" },
          "403": { description: "Only active drivers may update location" },
        },
      },
    },
    "/users/{id}/reviews": {
      get: {
        tags: ["Reviews"],
        summary: "Get paginated ratings and reviews for a user",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "User rating summary and paginated reviews" },
          "404": { description: "Account not found" },
        },
      },
    },
    "/rides/nearby-drivers": {
      get: {
        tags: ["Rides"],
        summary: "Find nearby online available drivers sorted by distance",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "lng", in: "query", required: true, schema: { type: "number" } },
          { name: "lat", in: "query", required: true, schema: { type: "number" } },
          { name: "radiusKm", in: "query", schema: { type: "number", default: 10 } },
        ],
        responses: {
          "200": { description: "List of nearby available drivers with distance and ETA" },
        },
      },
    },
    "/rides/estimate": {
      post: {
        tags: ["Rides"],
        summary: "Calculate estimated fare in BDT",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Estimated fare" },
        },
      },
    },
    "/rides": {
      get: {
        tags: ["Rides"],
        summary: "List rides visible to the current user",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Paginated ride list" } },
      },
      post: {
        tags: ["Rides"],
        summary: "Create a ride request (rider)",
        security: [{ bearerAuth: [] }],
        responses: {
          "201": { description: "Ride created" },
          "409": { description: "Rider already has an active ride" },
        },
      },
    },
    "/rides/incoming": {
      get: {
        tags: ["Rides"],
        summary: "List open ride requests for an online driver",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "List of open rides" } },
      },
    },
    "/rides/active": {
      get: {
        tags: ["Rides"],
        summary: "Get the current active ride for rider or driver",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Active ride or null" } },
      },
    },
    "/rides/{id}": {
      get: {
        tags: ["Rides"],
        summary: "Get details for a single ride",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Ride details" },
          "404": { description: "Ride not found" },
        },
      },
    },
    "/rides/{id}/status": {
      patch: {
        tags: ["Rides"],
        summary: "Transition ride status (accept, reject, picked_up, in_transit, completed, cancelled)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Updated ride" },
          "409": { description: "Invalid transition or ride unavailable" },
        },
      },
    },
    "/rides/{id}/location": {
      patch: {
        tags: ["Rides"],
        summary: "Update assigned driver GPS coordinates",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Location updated" },
          "409": { description: "No matching active ride" },
        },
      },
    },
    "/rides/{id}/rating": {
      post: {
        tags: ["Reviews"],
        summary: "Submit a 1-5 star rating and optional comment for a completed ride",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "201": { description: "Rating saved" },
          "409": { description: "Ride not completed or already rated" },
        },
      },
    },
    "/earnings": {
      get: {
        tags: ["Reporting"],
        summary: "Get driver gross earnings summary and daily series",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Earnings summary" } },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "Search and filter user accounts",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Paginated users" } },
      },
    },
    "/admin/users/{id}": {
      patch: {
        tags: ["Admin"],
        summary: "Approve, suspend, or block a user account",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Updated user" },
          "409": { description: "User has an active ride" },
        },
      },
    },
    "/rides/{id}/pay": {
      post: {
        tags: ["Rides"],
        summary: "Confirm sandbox payment for a completed ride",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Payment recorded" },
          "409": { description: "Ride not completed or already paid" },
        },
      },
    },
    "/admin/rides/{id}/cancel": {
      patch: {
        tags: ["Admin"],
        summary: "Admin force-cancel an active stuck ride with audit trail",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Ride force-cancelled" },
          "409": { description: "No active ride found" },
        },
      },
    },
    "/admin/audit-logs": {
      get: {
        tags: ["Admin"],
        summary: "Paginated admin action audit log",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Audit log page" } },
      },
    },
    "/admin/analytics": {
      get: {
        tags: ["Admin"],
        summary: "Platform ride counts, online drivers, and revenue series",
        security: [{ bearerAuth: [] }],
        responses: { "200": { description: "Analytics summary" } },
      },
    },
  },
};
