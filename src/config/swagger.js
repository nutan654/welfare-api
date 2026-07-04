const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Welfare Ops API',
      version: '1.0.0',
      description:
        'Multi-Tenant Welfare Operations Platform — secure backend for non-profit organizations. Supports authentication, RBAC, case management, volunteer dispatch, and geospatial search.',
      contact: { name: 'Welfare Ops Team' },
    },
    servers: [{ url: '/api/v1', description: 'V1 API' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.js'],
};

module.exports = swaggerJsdoc(options);
