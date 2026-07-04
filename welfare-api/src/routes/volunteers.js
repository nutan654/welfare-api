const { Router } = require('express');
const { body, query } = require('express-validator');
const {
  createVolunteer,
  listVolunteers,
  getVolunteer,
  updateAvailability,
  updateLocation,
  findNearest,
} = require('../controllers/volunteerController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Volunteers
 *   description: Volunteer management and geospatial dispatch
 *
 * /volunteers:
 *   post:
 *     summary: Create a volunteer profile
 *     tags: [Volunteers]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:      { type: string }
 *               phone:     { type: string }
 *               skills:    { type: array, items: { type: string } }
 *               latitude:  { type: number }
 *               longitude: { type: number }
 *               user_id:   { type: string, format: uuid }
 *     responses:
 *       201: { description: Volunteer created }
 */
router.post(
  '/',
  authenticate,
  authorize('admin', 'dispatcher'),
  [body('name').trim().notEmpty(), validate],
  createVolunteer
);

/**
 * @swagger
 * /volunteers:
 *   get:
 *     summary: List volunteers for your organization
 *     tags: [Volunteers]
 *     parameters:
 *       - in: query
 *         name: available
 *         schema: { type: boolean }
 *     responses:
 *       200: { description: Volunteer list }
 */
router.get('/', authenticate, listVolunteers);

/**
 * @swagger
 * /volunteers/nearest:
 *   get:
 *     summary: 🌍 Find nearest available volunteers (geospatial)
 *     tags: [Volunteers]
 *     parameters:
 *       - in: query
 *         name: lat
 *         required: true
 *         schema: { type: number }
 *       - in: query
 *         name: lng
 *         required: true
 *         schema: { type: number }
 *       - in: query
 *         name: radius_km
 *         schema: { type: number, default: 5 }
 *     responses:
 *       200: { description: Nearby available volunteers sorted by distance }
 */
router.get(
  '/nearest',
  authenticate,
  authorize('admin', 'dispatcher'),
  [
    query('lat').isFloat().withMessage('lat required'),
    query('lng').isFloat().withMessage('lng required'),
    validate,
  ],
  findNearest
);

/**
 * @swagger
 * /volunteers/{id}:
 *   get:
 *     summary: Get volunteer by ID
 *     tags: [Volunteers]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: Volunteer details }
 */
router.get('/:id', authenticate, getVolunteer);

/**
 * @swagger
 * /volunteers/{id}/availability:
 *   patch:
 *     summary: Toggle volunteer availability
 *     tags: [Volunteers]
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
 *               is_available: { type: boolean }
 *     responses:
 *       200: { description: Availability updated }
 */
router.patch(
  '/:id/availability',
  authenticate,
  [body('is_available').isBoolean(), validate],
  updateAvailability
);

/**
 * @swagger
 * /volunteers/{id}/location:
 *   patch:
 *     summary: Update volunteer live location
 *     tags: [Volunteers]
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
 *             required: [latitude, longitude]
 *             properties:
 *               latitude:  { type: number }
 *               longitude: { type: number }
 *     responses:
 *       200: { description: Location updated }
 */
router.patch(
  '/:id/location',
  authenticate,
  [body('latitude').isFloat(), body('longitude').isFloat(), validate],
  updateLocation
);

module.exports = router;
