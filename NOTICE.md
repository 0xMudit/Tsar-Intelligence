# Third-party notices

Tsar’s original code is released under [MIT](LICENSE). Third-party components retain their own terms.

- The interface uses [shadcn/ui](https://ui.shadcn.com/) registry components and [Vescrow 1.2 by Abdulmuiz Adelaja](https://tweakcn.com/themes/cml5dyjea000004jr66ytcg0l) with local contrast adjustments. See [MIT notice](notices/shadcn-ui-MIT.txt).
- Bundled dependencies include Electron, React, Radix, Lucide, Bricolage Grotesque, JetBrains Mono, Papa Parse, fflate and PDF.js. See [runtime notices](notices/runtime.txt). Electron also ships Chromium notices.
- Windows builds include the CPU runtime from [llama.cpp](https://github.com/ggml-org/llama.cpp), its [license](notices/llama.cpp-MIT.txt) and supporting runtime notices.
- [Qwen2.5 0.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) is separately downloaded under the [model’s Apache 2.0 terms](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/main/LICENSE). Weights are excluded from Git and the installer.
- The desktop packaging and update design was informed by [X1 Chat](https://github.com/0xMudit/x1-chat). Its data, models and release keys are separate.
