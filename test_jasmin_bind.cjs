const smpp = require('smpp');

const session = smpp.connect({
  url: 'smpp://34.203.241.190:2775',
  auto_enquire_link_period: 10000,
  debug: true
});

session.bind_transceiver({
  system_id: 'abdo',
  password: 'pass'
}, function(pdu) {
  if (pdu.command_status === 0) {
    console.log('Successfully bound to Jasmin SMPP!');
  } else {
    console.error('Failed to bind. Status:', pdu.command_status);
  }
  session.close();
});

session.on('error', function(err) {
  console.error('Connection error:', err.message);
});
