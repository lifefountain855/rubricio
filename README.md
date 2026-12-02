# rubric.io

Utilizes Typesafe.ai Jev judgement model to test against a rubric

### v1:
hardcoded questions, flexible file format and encoding, custom tolerance for confidence pass/fail

### v1.1:
dynamic questions setup, refactored calculation algorithms, added scoring with points and total points

### Coming soon:
custom instructions and graphical user interface


## Configuration

- clone the repo
- install with `pip`: 
  - `dotenv`
  - `asyncio`
  - `typesafe_sdk`
- edit the config in the python file and run with local testing files