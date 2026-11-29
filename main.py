import asyncio
from typesafe_sdk import AsyncTypeSafeClient, Choice, Noul, Score
import json
import os
from dotenv import load_dotenv

load_dotenv()


RED = "\033[31m"
GREEN = "\033[32m"
RESET = "\033[0m"
responsez = []
CONFIG={
    "api_key":os.getenv("TYPESAFE_API_KEY"),
    "testing":False,
    "printing":False,
    "model":"jev-latest",
    "state_properties":{
        "delimiter":";", # how to break up the states
        "file_format":"w***_scenarios.sql", # '***' replaced by index
        "file_encoding":"utf-8",
        "default_index":12, # default file number
        "pop_last":True # whether to pop the last state (usually end of file)
    },
    "confidence_tolerance":0.6 # percentage
}

def score_bar(score, max_score=100, length=10, tolerance = CONFIG["confidence_tolerance"]):
  filled = round(length * score / max_score)
  bar = ('GREEN' if score/max_score >= tolerance else 'RED' ) + ("█" * filled) + 'RESET' + "░" * (length - filled)
  return f"[{bar}] {score}/{max_score}"

def rescore(s): 
    return s.replace('\\u2588','█').replace('\\u2591','░').replace('GREEN',GREEN).replace('RESET',RESET).replace('RED',RED)


async def apicall(state,printr):
    async with AsyncTypeSafeClient(api_key=CONFIG["api_key"]) as client:
        response = await client.system_one(
            model=CONFIG["model"],
            state=state,
            questions={
                "sql": Noul(instructions="Is this query written in SQL?"),
                "matching": Score(
                    instructions="How well does this sql query match the scenario?",
                    criteria=["does not match or invalid sql", "valid sql but missing few points", "valid sql and accomplishes goal and all targets"],
                ),
                "errors": Choice(
                    instructions="What is the issue with this query not matching the scenario?",
                    criteria={"invalid SQL or will throw error": 'err', "doesn't accomplish goal in scenario": 'miss_goal', "other": None, "no errors":'n/a'},
                ),
            },
        )
    responseX = json.loads(response.model_dump_json())["answers"]
    # print(json.dumps(responseX),indent=4)
    return responseX


def usefile(index=CONFIG["state_properties"]["default_index"]):
    try:
        indexfilename=CONFIG["state_properties"]["file_format"].replace('***',f"{index}")
        with open(indexfilename,"r", encoding=CONFIG["state_properties"]["file_encoding"]) as f:
            dat=f.read()
        dat=dat.split(CONFIG["state_properties"]["delimiter"])
        if len(dat)>1 and CONFIG["state_properties"]["pop_last"]: dat.pop(-1)
        return dat
    except FileNotFoundError:
        raise FileNotFoundError

async def main():
    testing=input("testing? y / n (default)\n    ")
    scenarios = usefile()
    if testing == 'y':
        scenarios = scenarios[0:1]
    printr=input('print tests? y / n (default)\n  ')=='y'

    if printr: print(scenarios,'\n\n')
    i=1
    for s in scenarios:
        s1 = await apicall(state=s,printr=printr)
        if printr: print(s1,'\n')
        s1["scenario"] = i
        s1["sql"] = score_bar(s1["sql"]["noul"],1)+f"  [{"GREENValid" if s1["sql"]["noul"] > 0.9 else "REDInvalid" }RESET]"
        s1["matching"] = {
            "score":score_bar(s1["matching"]["score"],2,tolerance=0.75)+f"  [{"GREENPass" if s1["matching"]["score"] > 1.5 else "REDFail" }RESET]",
            "confidence":score_bar(s1["matching"]["confidence"],1),
        }
        s1["errors"] = {
            max(s1["errors"]["probabilities"], key=s1["errors"]["probabilities"].get):score_bar(max(s1["errors"]["probabilities"].values()),1,tolerance=0.4),
            "confidence":score_bar(s1["errors"]["confidence"],1),
        }
        if printr: print(s1,'\n')
        responsez.append(s1)
        i=i+1
    allresponsez=rescore(json.dumps(responsez,indent=4))
    print(allresponsez)
    
if __name__ == "__main__":
    asyncio.run(main())