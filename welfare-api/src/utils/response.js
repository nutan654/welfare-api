const success = (res, data = {}, message = 'Success', statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, data });

const created = (res, data = {}, message = 'Created') =>
  success(res, data, message, 201);

const error = (res, message = 'Internal Server Error', statusCode = 500, errors = null) => {
  const payload = { success: false, message };
  if (errors) payload.errors = errors;
  return res.status(statusCode).json(payload);
};

const notFound = (res, message = 'Resource not found') => error(res, message, 404);
const forbidden = (res, message = 'Access denied') => error(res, message, 403);
const unauthorized = (res, message = 'Unauthorized') => error(res, message, 401);
const badRequest = (res, message = 'Bad request', errors = null) =>
  error(res, message, 400, errors);

module.exports = { success, created, error, notFound, forbidden, unauthorized, badRequest };
