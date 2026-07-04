const { Router } = require('express');
const { body } = require('express-validator');
const {
  createOrganization,
  listOrganizations,
  getOrganization,
  getOrgStats,
} = require('../controllers/organizationController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Organizations
 *   description: Organization management (multi-tenancy root)
 *
 * /organizations:
 *   post:
 *     summary: Create a new organization (public onboarding)
 *     tags: [Organizations]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, slug]
 *             properties:
 *               name:      { type: string, example: "Hope NGO" }
 *               slug:      { type: string, example: "hope-ngo" }
 *               city:      { type: string }
 *               state:     { type: string }
 *               email:     { type: string }
 *               phone:     { type: string }
 *               latitude:  { type: number }
 *               longitude: { type: number }
 *     responses:
 *       201: { description: Organization created }
 */
router.post(
  '/',
  [
    body('name').trim().notEmpty(),
    body('slug')
      .trim()
      .notEmpty()
      .matches(/^[a-z0-9-]+$/)
      .withMessage('Slug must be lowercase alphanumeric with hyphens'),
    body('email').optional().isEmail(),
    validate,
  ],
  createOrganization
);

/**
 * @swagger
 * /organizations:
 *   get:
 *     summary: List all organizations (superadmin only)
 *     tags: [Organizations]
 *     responses:
 *       200: { description: List of organizations }
 */
router.get('/', authenticate, authorize('superadmin'), listOrganizations);

/**
 * @swagger
 * /organizations/{id}:
 *   get:
 *     summary: Get organization by ID
 *     tags: [Organizations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: Organization details }
 */
router.get('/:id', authenticate, getOrganization);

/**
 * @swagger
 * /organizations/{id}/stats:
 *   get:
 *     summary: Get organization dashboard stats (cached 60s)
 *     tags: [Organizations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: Dashboard statistics }
 */
router.get('/:id/stats', authenticate, getOrgStats);

module.exports = router;
