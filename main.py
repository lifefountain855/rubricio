import asyncio
from typesafe_sdk import AsyncTypeSafeClient, Choice, Noul, Score
import json
import os
from dotenv import load_dotenv
load_dotenv()

RED = "\033[31m"
GREEN = "\033[32m"
RESET = "\033[0m"

INSTRUCTION="Rate how completely the state accomplishes the critera"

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
    "confidence_tolerance":0.6, # percentage
    "questions":[
        {
            "title":"validity",
            "points":10,
            "question":Score(instructions=INSTRUCTION,criteria=[
                "the code is not sql", "the code is SQL could potentially throw errors", "the code is valid SQL and will likely not throw errors in a MYSQL"
            ]),
            "tolerance":0.65
        },
        {
            "title":"goal",
            "points":20,
            "question":Score(instructions=INSTRUCTION,criteria=[
                "does not match the intended goal of the scenario", "accomplishes the main goal but missing few points, filters, or ordering", "accomplishes goal and all targets, filtering, and ordering"
            ])
        },
    ],
}

def score_bar(score, max_score=100, length=10, tolerance = CONFIG["confidence_tolerance"]):
  filled = round(length * score / max_score)
  bar = ('GREEN' if score/max_score >= tolerance else 'RED' ) + ("█" * filled) + 'RESET' + "░" * (length - filled)
  return f"[{bar}] {score}/{max_score}"

def rescore(s): 
    return s.replace('\\u2588','█').replace('\\u2591','░').replace('GREEN',GREEN).replace('RESET',RESET).replace('RED',RED)


async def apicall(state,qs,printr):
    questions={}
    for q in qs:
        questions[q["title"]]=q["question"]
    if printr: print(questions)
    async with AsyncTypeSafeClient(api_key=CONFIG["api_key"]) as client:
        response = await client.system_one(
            model=CONFIG["model"],
            state=state,
            questions=questions
        )
    responseX = json.loads(response.model_dump_json())["answers"]
    if printr: print(json.dumps(responseX,indent=4))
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
        scenarios = [scenarios[0]]
    printr=input('print tests? y / n (default)\n  ')=='y'

    if printr: print(scenarios,'\n\n')
    i=1
    allpoints=0
    all_possible_points=0
    for s in scenarios:
        s1 = await apicall(state=s,qs=CONFIG["questions"],printr=printr)
        s2={}
        ii=0
        sumpoints=0
        possible_points=0
        for k,v in s1.items():
            s2[k]={}
            pts=0
            thisq=CONFIG["questions"][ii]
            if "tolerance" in thisq: 
                tolerance=thisq["tolerance"]
            else: 
                tolerance=CONFIG["confidence_tolerance"]
            match v["type"]:
                case "score":
                    pospts=thisq["points"]
                    pts=round((v["score"]/(len(v["legend"])-1))*pospts)
                    s2[k]["score"] = score_bar(v["score"],(len(v["legend"])-1),10,tolerance)
                    s2[k]["confidence"] = score_bar(v["confidence"],1)
                    s2[k]["points"]=f"{pts}/{pospts}"
                case _: 
                    s2[k]="notsure"
            s1[k]=s2[k]
            sumpoints=sumpoints+pts
            possible_points=possible_points+pospts
            ii=ii+1
        s1["scenario"] = i
        s1["total_points"]=f"{sumpoints}/{possible_points}"
        
        if printr: print(s1,'\n')
        responsez.append(s1)
        allpoints=allpoints+sumpoints
        all_possible_points=all_possible_points+possible_points
        i=i+1
    responsez.append({"final_points":f"{allpoints}/{all_possible_points}","projected_grade":round((allpoints/all_possible_points)*100)})
    allresponsez=rescore(json.dumps(responsez,indent=4))
    print(allresponsez)
    
if __name__ == "__main__":
    asyncio.run(main())