import { Router } from 'express';
import { orderSchema } from './orderSchema.ts';
import type { OrderService } from './orderService.ts';

export function orderRoutes(service: OrderService): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    res.json(await service.quote(orderSchema.parse(req.body)));
  });

  return router;
}
