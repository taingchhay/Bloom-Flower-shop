import express from 'express';

import { getSummary } from '../controllers/me.controller.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/summary', getSummary);

export default router;
