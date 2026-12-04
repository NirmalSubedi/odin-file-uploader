import bcrypt from "bcrypt";
import passport from "passport";
import { Strategy as LocalsStrategy } from "passport-local";
import * as db from "../db/queries.js";
import { UnauthorizedError } from "../errors/UnauthorizedError.js";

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
