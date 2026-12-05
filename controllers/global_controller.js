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

export const request_logger = (req, res, next) => {
  const request_start_time = performance.now();
  const time_of_request = new Date().toISOString();

  res.once("close", () => {
    const response_duration =
      (performance.now() - request_start_time).toFixed(4) + "ms";

    console.log(
      `${time_of_request} - ${req.method} ${req.originalUrl} ${res.statusCode} - ${response_duration}`,
    );
  });

  next();
};
