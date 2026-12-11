import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { auditar } from "./log.middleware.js";
import { soloAdmin } from "../users/admin.middleware.js";
import { listar, vaciar } from "./log.controller.js";
import { ACCION_LISTAR } from "./log.service.js";

const router = Router();

// Solo el administrador: los logs tienen IP, navegador y correos
router.get("/", auditar(ACCION_LISTAR), authenticate, soloAdmin, listar);
router.delete("/", auditar("logs.vaciar"), authenticate, soloAdmin, vaciar);

export default router;
