const { Router } = require('express');
const { body } = require('express-validator');
const {
  createCase,
  listCases,
  getCase,
  updateCase,
  assignCase,
  deleteCase,
} = require('../controllers/caseController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const auditLog = require('../middleware/auditLog');

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Cases
 *   description: Welfare case management
 *
 * /cases:
 *   post:
 *     summary: Create a new case
 *     tags: [Cases]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title:       { type: string, example: "Food required for 5 families" }
 *               description: { type: string }
 *               category:    { type: string, example: "food" }
 *               priority:    { type: string, enum: [low, medium, high, critical] }
 *               address:     { type: string }
 *               latitude:    { type: number }
 *               longitude:   { type: number }
 *     responses:
 *       201: { description: Case created }
 */
router.post(
  '/',
  authenticate,
  [body('title').trim().notEmpty(), validate],
  auditLog('CASE_CREATED', 'cases'),
  createCase
);

/**
 * @swagger
 * /cases:
 *   get:
 *     summary: List cases for your organization
 *     tags: [Cases]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [open, assigned, in_progress, resolved, closed] }
 *       - in: query
 *         name: priority
 *         schema: { type: string, enum: [low, medium, high, critical] }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paginated case list }
 */
router.get('/', authenticate, listCases);

/**
 * @swagger
 * /cases/{id}:
 *   get:
 *     summary: Get case by ID
 *     tags: [Cases]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: Case details }
 */
router.get('/:id', authenticate, getCase);

/**
 * @swagger
 * /cases/{id}:
 *   patch:
 *     summary: Update case details or status
 *     tags: [Cases]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:       { type: string }
 *               description: { type: string }
 *               status:      { type: string }
 *               priority:    { type: string }
 *     responses:
 *       200: { description: Case updated }
 */
router.patch('/:id', authenticate, authorize('admin', 'dispatcher'), updateCase);

/**
 * @swagger
 * /cases/{id}/assign:
 *   post:
 *     summary: Assign a volunteer to a case
 *     tags: [Cases]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [volunteer_id]
 *             properties:
 *               volunteer_id: { type: string, format: uuid }
 *     responses:
 *       200: { description: Volunteer assigned }
 */
router.post(
  '/:id/assign',
  authenticate,
  authorize('admin', 'dispatcher'),
  [body('volunteer_id').isUUID(), validate],
  auditLog('CASE_ASSIGNED', 'cases', (req) => req.params.id),
  assignCase
);

/**
 * @swagger
 * /cases/{id}:
 *   delete:
 *     summary: Close a case (admin only)
 *     tags: [Cases]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: Case closed }
 */
router.delete('/:id', authenticate, authorize('admin'), deleteCase);

module.exports = router;
