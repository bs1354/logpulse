import type { Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';

const LEVELS = ['debug', 'info', 'warn', 'error', 'critical'] as const;

export const validateLogBody = [
  body('level')
    .isIn([...LEVELS])
    .withMessage(`level must be one of: ${LEVELS.join(', ')}`),
  body('service')
    .isString()
    .trim()
    .notEmpty()
    .isLength({ max: 50 })
    .withMessage('service is required (max 50 chars)'),
  body('message')
    .isString()
    .trim()
    .notEmpty()
    .isLength({ max: 2000 })
    .withMessage('message is required (max 2000 chars)'),
  body('durationMs')
    .optional({ values: 'null' })
    .isNumeric()
    .toFloat()
    .withMessage('durationMs must be a number'),
  body('statusCode')
    .optional({ values: 'null' })
    .isInt()
    .toInt()
    .withMessage('statusCode must be an integer'),
  body('userId')
    .optional({ values: 'null' })
    .isString()
    .isLength({ max: 200 })
    .withMessage('userId must be a string'),
  body('metadata')
    .optional()
    .isObject()
    .withMessage('metadata must be an object'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('tags must be an array'),
  body('tags.*').optional().isString(),
  (req: Request, res: Response, next: NextFunction): void => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(422).json({ errors: errors.array() });
      return;
    }
    next();
  },
];
