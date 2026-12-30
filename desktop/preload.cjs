const { contextBridge, ipcRenderer } = require("electron");
const invoke =
  (channel) =>
  (...args) =>
    ipcRenderer.invoke(channel, ...args);
contextBridge.exposeInMainWorld("tsar", {
  load: invoke("load"),
  beginFolder: invoke("folder:begin"),
  nextFile: invoke("folder:step"),
  disconnect: invoke("folder:remove"),
  cancelFolder: invoke("folder:cancel"),
  add: invoke("add"),
  remove: invoke("remove"),
  setting: invoke("setting"),
  updates: invoke("updates"),
  install: invoke("install"),
  model: invoke("model"),
  recognize: invoke("recognize"),
  ask: invoke("ask"),
  stop: invoke("stop"),
  onUpdate: (fn) => {
    const cb = (_, data) => fn(data);
    ipcRenderer.on("status", cb);
    return () => ipcRenderer.removeListener("status", cb);
  },
});
