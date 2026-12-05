import { PrismaSessionStore } from "@quixo3/prisma-session-store";
import express_session from "express-session";
import {
  NODE_ENV,
  SESSION_COOKIE_MAX_AGE,
  SESSION_PRUNE_INTERVAL,
  SESSION_SECRET,
} from "../config.js";
import { prisma } from "../db/prisma.js";

const session_options = {
  cookie: {
    maxAge: SESSION_COOKIE_MAX_AGE,
  },
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: new PrismaSessionStore(prisma, {
    checkPeriod: SESSION_PRUNE_INTERVAL,
    dbRecordIdIsSessionId: true,
    sessionModelName: "user_sessions",
  }),
};

export const express_session_setup = (app) => {
  if (NODE_ENV === "production") {
    session_options.cookie.secure = true;
    app.set("trust proxy", 1);
  }
  return express_session(session_options);
};

export const views_value_assigner = (req, res, next) => {
  res.locals.user = req.user;
  res.locals.session = req.session;
  res.locals.page = {
    req_url: req.originalUrl,
  };
  next();
};
