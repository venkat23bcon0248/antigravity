const EventEmitter = require('events');

class EventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(50);
  }

  publish(channel, data) {
    this.emit(channel, { ...data, _timestamp: Date.now() });
  }

  subscribe(channel, handler) {
    this.on(channel, handler);
    return () => this.off(channel, handler);
  }
}

const eventBus = new EventBus();

module.exports = eventBus;
