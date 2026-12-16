"""Contract checks without downloading the simulator."""
import unittest

from .api import Episode, Step
from .session import Session


class Fixture:
    views = ["front"]
    axes = ["X","Y","Z","Grip"]
    arms = ["A","B"]
    metadata = {"secret":123}
    pulse = (2,3)

    def __init__(self):
        self.actions = []

    def step(self, commands):
        self.actions.append(commands)
        return Step(.25, len(self.actions)==2)


def start(metric, steps=5):
    return Session(Fixture(), Episode("test","A+B",123,steps),metric,"Lift","en")


class Tests(unittest.TestCase):
    def test_latch_and_budget(self):
        s = start("any",3)
        s.advance(dict(op="axis",arm=1,i=3,value=1))
        s.advance(dict(op="drag",arm=0,x=.25,y=-.5))
        self.assertTrue(s.done and s.success)
        self.assertEqual(s.steps,3)
        self.assertEqual(s.env.actions[-1],[[.25,-.5,0.,-1],[0.,0.,0.,1]])
        self.assertNotIn("seed",s.public)
        self.assertNotIn("secret",s.public)
        self.assertNotIn("success",s.public)

    def test_synchronized_translation(self):
        s = start("final", 8)
        s.advance(dict(op="axis",arm=0,i=3,value=1))
        s.advance(dict(op="axis",arm="all",i=2,value=.25))
        self.assertEqual(s.env.actions[1],[[0.,0.,.25,1],[0.,0.,.25,-1]])
        s.advance(dict(op="axis",arm="all",i=3,value=-1))
        self.assertEqual(s.grip,[-1,-1])

    def test_metrics(self):
        for metric, expected in [("any",True),("final",False),("return",None)]:
            s = start(metric)
            s.advance(dict(op="axis",arm=0,i=1,value=1))
            self.assertIs(s.success,expected)
            self.assertEqual(s.reward,.75)
            self.assertEqual(s.env.actions[-1][0][1],0.)
