module.exports = {
  apps: [
    {
      name: "automations",
      script: "./dist/index.js",
      instances: 1,             
      exec_mode: "fork",         
      autorestart: true,        
      max_memory_restart: '1536M',
      watch: false,
      merge_logs: true,
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      log_date_format: "YYYY-MM-DD HH:mm Z",
      node_args: "--max-old-space-size=1536"
    }
  ]
};
