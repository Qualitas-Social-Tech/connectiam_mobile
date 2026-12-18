# Third-party notices

This project is released under the [MIT License](LICENSE). Some files
contain or adapt code from the open-source projects listed below. Each is
used under its own license, and its copyright notice is reproduced here.

Dependencies installed through npm, CocoaPods or Gradle are not listed;
they are distributed by their own authors under their own licenses.

## MIT-licensed code

| Project | Copyright | Where it is used |
|---|---|---|
| [Doppio](https://github.com/NagariaHussain/doppio) | Copyright (c) 2022 Md. Hussain Nagaria | Cookie-based session detection in `src/services/authService.js` |
| [frappe-react-sdk](https://github.com/The-Commit-Company/frappe-react-sdk) | Copyright (c) 2022 Nikhil Kothari | Socket setup and token handling in `src/services/api/socket.js`; the DocType listener in `src/composables/useFrappeDocTypeListener.js` |
| [frappe-js-sdk](https://github.com/The-Commit-Company/frappe-js-sdk) | Copyright (c) 2021 Nikhil Kothari | Default request headers in `src/services/api/config.js` |
| [Heroicons](https://github.com/tailwindlabs/heroicons) | Copyright (c) Tailwind Labs, Inc. | Inline SVG icons in some components under `src/` |
| [Capacitor](https://github.com/ionic-team/capacitor) | Copyright (c) 2017-present Drifty Co. | The generated project files under `android/` and `ios/` |

The MIT License:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Apache-2.0-licensed code

| Project | Copyright | Where it is used |
|---|---|---|
| [Firebase iOS quickstart](https://github.com/firebase/quickstart-ios) | Copyright (c) 2016 Google Inc. | Push-notification setup in `ios/App/App/AppDelegate.swift` (modified) |
| [Android developer documentation samples](https://developer.android.com/develop/ui/views/layout/edge-to-edge) | Copyright The Android Open Source Project | Window-insets handling in `MainActivity.java` (modified) |
| [Gradle Wrapper](https://github.com/gradle/gradle) | Copyright the original authors | `android/gradlew`, `android/gradlew.bat`, `android/gradle/wrapper/` (unmodified) |

Licensed under the Apache License, Version 2.0. You may obtain a copy of the
license at <https://www.apache.org/licenses/LICENSE-2.0>. Unless required by
applicable law or agreed to in writing, software distributed under the license
is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
KIND, either express or implied.
