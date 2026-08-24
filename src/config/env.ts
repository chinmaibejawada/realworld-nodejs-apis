const env = {
  jwtSecret: process.env.JWT_SECRET as string,
  dbPassword: process.env.DB_PASSWORD as string,
  port: Number(process.env.PORT) || 7000,
};

export default env;
