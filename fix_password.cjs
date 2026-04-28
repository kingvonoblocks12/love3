const bcrypt = require('bcryptjs');
const pg = require('pg');

async function fix() {
  const password = 'X9@#Lm$2!Qz7^VpA3&k';
  console.log('Password to hash:', password);
  console.log('Password length:', password.length);
  console.log('Contains $2:', password.includes('$2'));
  
  const hash = bcrypt.hashSync(password, 10);
  console.log('Generated hash:', hash);
  
  // Verify the hash works
  const verify = bcrypt.compareSync(password, hash);
  console.log('Verify hash matches:', verify);
  
  // Connect to DB and update
  const dbUrl = 'postgresql://postgres.lsluvqefiwpjvpihelrx:WFfwwf6565%2463fwWFW%24%25@aws-1-eu-west-2.pooler.supabase.com:6543/postgres';
  const client = new pg.Client({ connectionString: dbUrl });
  await client.connect();
  
  // Update the password
  await client.query('UPDATE users SET password = $1 WHERE username = $2', [hash, 'Mgs2026eg']);
  console.log('Password updated in database!');
  
  // Verify by reading it back
  const res = await client.query('SELECT password FROM users WHERE username = $1', ['Mgs2026eg']);
  const storedHash = res.rows[0].password;
  console.log('Stored hash:', storedHash);
  
  const finalCheck = bcrypt.compareSync(password, storedHash);
  console.log('FINAL VERIFICATION - password matches stored hash:', finalCheck);
  
  await client.end();
}

fix().catch(console.error);
