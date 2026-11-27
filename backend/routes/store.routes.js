import express from 'express';

import { getStoreConfig } from '../controllers/store.controller.js';

const router = express.Router();

router.get('/config', getStoreConfig);

export default router;
