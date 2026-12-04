import bcrypt from "bcrypt";
import { body, matchedData, validationResult } from "express-validator";
import passport from "passport";
import { Strategy as LocalsStrategy } from "passport-local";
import * as db from "../db/queries.js";
import { UnauthorizedError } from "../errors/UnauthorizedError.js";
import { correct_values_for } from "./error_controller.js";
import {
  check_signin,
  check_signup,
  check_signup_email_collision,
} from "./validate_controller.js";

const customFields = {
  usernameField: "email",
};

passport.use(
  new LocalsStrategy(customFields, async (email, password, done) => {
    try {
      const user = await db.select_user({ email });
      if (!user)
        return done(null, false, {
          path: "email",
          msg: "No user exists with that email.",
        });

      const match = await bcrypt.compare(password, user.password);
      if (!match)
        return done(null, false, {
          path: "password",
          msg: "Incorrect password.",
        });

      return done(null, user);
    } catch (error) {
      done(error);
    }
  }),
);

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

export const check_auth = (config) => (req, res, next) => {
  if (req.isAuthenticated()) next();
  else if (config?.on_fail) config.on_fail(req, res, next);
  else
    next(
      new UnauthorizedError(
        `You need to sign in to ${req.method.toLowerCase()} ${req.originalUrl}.`,
      ),
    );
};

export const get__signup = (req, res) => {
  res.render("signup");
};

export const post__signup = [
  check_signup,
  check_signup_email_collision,
  correct_values_for("signup"),
  async (req, res, next) => {
    req.login(req.user, (error) => {
      if (error) return next(error);
      res.redirect("/folders");
    });
  },
];

export const get__signin = (req, res) => {
  if (req.session?.locals_values) {
    res.locals.values = req.session.locals_values;
    delete req.session.locals_values;
  }
  res.render("signin");
  if (req.session?.auth_fail_info) delete req.session.auth_fail_info;
};

export const post__signin = [
  check_signin,
  correct_values_for("signin"),
  (req, res, next) => {
    passport.authenticate("local", (error, user, info) => {
      if (error) return next(error);
      if (!user) {
        if (info) req.session.auth_fail_info = info;
        req.session.locals_values = matchedData(req, { onlyValidData: false });
        return res.redirect("/signin");
      }
      req.login(user, (error) => {
        if (error) return next(error);
        res.redirect("/folders");
      });
    })(req, res, next);
  },
];

export const get__signout = (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    res.redirect("/");
  });
};
